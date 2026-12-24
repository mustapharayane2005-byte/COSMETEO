"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { createSessionClient } from "@/lib/supabase/session";
import { getSupabaseEnv, PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/env";

export type ActionState = { ok?: string; error?: string };

const BADGES = ["Top vente", "Cadeau", "Nouveauté"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIX_MAX = 100_000_000;

/** Connexion : e-mail + mot de passe uniquement (pas d'inscription). Message d'erreur volontairement générique. */
export async function login(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const generique = { error: "Identifiants incorrects" };
  if (!email || !password || email.length > 254 || password.length > 200 || !getSupabaseEnv()) return generique;
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return generique;
  redirect("/admin");
}

export async function logout() {
  if (getSupabaseEnv()) {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

/** Pages publiques à régénérer après une modification (le changement apparaît tout de suite sur le site). */
function rafraichirSite(slug: string) {
  updateTag("catalogue");
  for (const p of ["/", "/boutique", "/marques", `/produit/${slug}`, "/cadeaux", "/nouveautes", "/promotions", "/top-ventes"]) revalidatePath(p);
  // Menu, pied de page, familles, marques, recherche : tout ce qui dépend du catalogue.
  revalidatePath("/", "layout");
}

/** Entier ≥ 0 ; vide → null ; invalide → undefined. */
function entier(v: FormDataEntryValue | null): number | null | undefined {
  const s = String(v ?? "").trim().replace(/\s/g, "");
  if (s === "") return null;
  if (!/^\d+$/.test(s)) return undefined;
  const n = Number(s);
  return n <= PRIX_MAX ? n : undefined;
}

/** Texte nettoyé ; vide → null ; trop long → undefined. */
function texte(v: FormDataEntryValue | null, max: number): string | null | undefined {
  const s = String(v ?? "").trim();
  if (s.length > max) return undefined;
  return s === "" ? null : s;
}

export async function updateProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();

  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return { error: "Produit introuvable." };

  const name = texte(formData.get("name"), 200);
  if (!name) return { error: "Le nom est obligatoire (200 caractères maximum)." };
  const description = texte(formData.get("description"), 5000);
  if (description === undefined) return { error: "Description trop longue (5 000 caractères maximum)." };
  const brand = texte(formData.get("brand"), 100);
  if (brand === undefined) return { error: "Marque trop longue (100 caractères maximum)." };
  const format = texte(formData.get("format"), 60);
  if (format === undefined) return { error: "Format trop long (60 caractères maximum)." };

  const categoryId = String(formData.get("category_id") ?? "");
  if (!UUID.test(categoryId)) return { error: "Choisissez une catégorie." };
  const { data: cat } = await supabase.from("categories").select("id").eq("id", categoryId).maybeSingle();
  if (!cat) return { error: "Catégorie inconnue." };

  const price = entier(formData.get("price"));
  if (price === undefined) return { error: "Prix invalide : entier en FCFA, 0 ou plus (vide = « Prix bientôt disponible »)." };
  const oldPrice = entier(formData.get("old_price"));
  if (oldPrice === undefined) return { error: "Ancien prix invalide : entier en FCFA (vide = pas de promotion)." };
  if (oldPrice !== null && (price === null || oldPrice <= price)) return { error: "L'ancien prix doit être supérieur au prix actuel." };
  const stock = entier(formData.get("stock"));
  if (stock === undefined) return { error: "Stock invalide : entier 0 ou plus (vide = disponible, 0 = rupture)." };

  const badge = String(formData.get("badge") ?? "");
  if (badge !== "" && !BADGES.includes(badge)) return { error: "Badge inconnu." };

  const { data, error } = await supabase
    .from("products")
    .update({
      name,
      description,
      brand,
      format,
      category_id: categoryId,
      price_xof: price,
      old_price_xof: oldPrice,
      stock,
      badge: badge === "" ? null : badge,
      is_active: formData.get("is_active") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("slug");
  if (error || !data || data.length === 0) return { error: "Enregistrement refusé. Reconnectez-vous puis réessayez." };

  rafraichirSite(data[0].slug);
  return { ok: "Modifications enregistrées. Elles sont visibles sur le site." };
}

/** Enregistre la photo déjà envoyée dans le bucket : image_url = URL publique, image_provisional = false. */
export async function setProductImage(id: string, url: string): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const env = getSupabaseEnv();
  const prefixe = env ? `${env.url}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/products/` : null;
  if (!prefixe || !UUID.test(id) || !url.startsWith(prefixe) || !/^[a-z0-9-]+-\d+\.(webp|jpg)$/.test(url.slice(prefixe.length))) {
    return { error: "Adresse de photo refusée." };
  }
  const { data, error } = await supabase
    .from("products")
    .update({ image_url: url, image_provisional: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("slug");
  if (error || !data || data.length === 0) return { error: "Photo envoyée, mais l'enregistrement a échoué. Réessayez." };
  rafraichirSite(data[0].slug);
  return { ok: "Photo enregistrée." };
}
