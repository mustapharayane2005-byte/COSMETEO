"use server";

import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCatalogue } from "@/data/products";
import { CHECKOUT_PRET, COMMANDE_INDISPONIBLE, COOKIE_COMMANDE } from "@/lib/checkout";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { verifierTurnstile } from "@/lib/turnstile";

export type CommandeState = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nettoyer = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Traduit les erreurs de la fonction create_order en messages clairs. */
function messageErreur(message: string): string {
  const m = message.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  // Verrous de la base (create_order) : testés en premier.
  if (m.includes("trop de commandes")) return "Trop de commandes avec ce numéro en peu de temps, réessayez plus tard";
  if (m.includes("service sature")) return "Service très sollicité, réessayez dans quelques minutes";
  if (m.includes("acces refuse")) {
    console.error("[commande] create_order a répondu « Acces refuse » : ORDER_GATE_SECRET ne correspond pas au secret de la base.");
    return "Commande momentanément indisponible";
  }
  if (m.includes("stock insuffisant")) {
    const detail = message.replace(/^.*?stock insuffisant\s*[:\-–]?\s*/i, "").trim();
    return detail && detail.length <= 80 ? `Stock insuffisant pour ${detail}. Réduisez la quantité ou retirez ce produit.` : "Stock insuffisant pour l'un des produits de votre panier. Réduisez la quantité ou retirez-le.";
  }
  if (m.includes("produit indisponible")) return "Ce produit n'est plus disponible. Retirez-le de votre panier pour continuer.";
  if (m.includes("quantite")) return "Une quantité est invalide. Vérifiez votre panier.";
  if (m.includes("panier")) return "Votre panier est vide ou invalide. Vérifiez-le puis réessayez.";
  if (m.includes("telephone")) return "Numéro de téléphone invalide.";
  if (m.includes("adresse")) return "Adresse de livraison invalide.";
  if (m.includes("nom")) return "Nom invalide : saisissez votre prénom et votre nom.";
  return "La commande n'a pas pu être enregistrée. Réessayez ou contactez-nous.";
}

/**
 * Enregistre la commande via la fonction Postgres create_order (clé publishable).
 * Le navigateur n'envoie QUE des identifiants produit et des quantités : les prix et le total sont recalculés par la base.
 */
export async function passerCommande(_: CommandeState, formData: FormData): Promise<CommandeState> {
  if (!CHECKOUT_PRET) return { error: COMMANDE_INDISPONIBLE };

  // Champ piège : un humain ne le voit pas. Rempli → on ignore la commande sans message d'erreur.
  if (nettoyer(formData.get("website"), 200)) redirect("/commande/merci");

  const prenom = nettoyer(formData.get("prenom"), 80);
  const nom = nettoyer(formData.get("nom"), 80);
  const phone = nettoyer(formData.get("phone"), 25);
  const address = nettoyer(formData.get("address"), 300);
  const notes = nettoyer(formData.get("notes"), 500);

  if (prenom.length < 2 || nom.length < 2) return { error: "Saisissez votre prénom et votre nom." };
  const chiffres = phone.replace(/\D/g, "");
  if (!/^[0-9+ .()-]+$/.test(phone) || chiffres.length < 8 || chiffres.length > 15) return { error: "Numéro de téléphone invalide (8 à 15 chiffres)." };
  if (address.length < 8) return { error: "Indiquez une adresse de livraison complète (quartier, repère)." };
  if (formData.get("accepte") !== "on") return { error: "Acceptez les conditions de livraison et de retour pour continuer." };

  // Panier : uniquement { product_id, quantity }, jamais de prix.
  let brut: unknown;
  try {
    brut = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: "Votre panier est invalide. Rechargez la page." };
  }
  if (!Array.isArray(brut) || brut.length === 0 || brut.length > 40) return { error: "Votre panier est vide." };
  const quantites = new Map<string, number>();
  for (const l of brut as { product_id?: unknown; quantity?: unknown }[]) {
    const id = typeof l?.product_id === "string" ? l.product_id : "";
    const q = Number(l?.quantity);
    if (!UUID.test(id) || !Number.isInteger(q) || q < 1 || q > 99) {
      return { error: "Un produit de votre panier n'est plus valide. Retirez-le puis réessayez." };
    }
    quantites.set(id, Math.min(99, (quantites.get(id) ?? 0) + q));
  }
  const items = [...quantites].map(([product_id, quantity]) => ({ product_id, quantity }));

  const env = getSupabaseEnv();
  if (!env || !(await getCatalogue()).fromDatabase) return { error: COMMANDE_INDISPONIBLE };

  // Verrou serveur : secret partagé avec la base, jamais exposé au navigateur (pas de NEXT_PUBLIC_).
  const gate = process.env.ORDER_GATE_SECRET;
  if (!gate) {
    if (process.env.NODE_ENV === "production") {
      console.error("[commande] ORDER_GATE_SECRET absente : commande refusée.");
      return { error: "Commande momentanément indisponible" };
    }
    return { error: "[Développement] ORDER_GATE_SECRET est absente de .env.local : ajoutez-la (même valeur que dans la base) puis relancez le serveur." };
  }

  // Anti-robot : AVANT create_order, après les autres contrôles (un jeton ne sert qu'une fois).
  const entetes = await headers();
  const ip = entetes.get("x-forwarded-for")?.split(",")[0]?.trim() || entetes.get("x-real-ip") || null;
  const verification = await verifierTurnstile(formData.get("cf-turnstile-response"), ip);
  if (verification === "indisponible") return { error: "Commande momentanément indisponible" };
  if (verification !== "ok") return { error: "Vérification anti-robot échouée, réessayez" };

  // Client sans cache : un appel de commande ne doit jamais être mis en cache.
  const supabase = createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supabase.rpc("create_order", {
    p_name: `${prenom} ${nom}`,
    p_phone: phone,
    p_address: address,
    p_notes: notes || null,
    p_items: items,
    p_gate: gate,
  });
  if (error) return { error: messageErreur(error.message ?? "") };

  const res = (Array.isArray(data) ? data[0] : data) as { order_number?: string | number; total_xof?: number } | null;
  if (!res || res.order_number == null) return { error: "La commande n'a pas pu être confirmée. Contactez-nous avant de réessayer." };

  // Numéro et total (calculés par la base) transmis à la page de confirmation par un cookie court : ni lisible ni modifiable par le navigateur.
  (await cookies()).set(COOKIE_COMMANDE, JSON.stringify({ n: res.order_number, t: res.total_xof ?? null }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/commande",
    maxAge: 60 * 60,
  });
  redirect("/commande/merci");
}
