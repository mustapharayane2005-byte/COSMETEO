"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/admin/auth";
import { createSessionClient } from "@/lib/supabase/session";
import { brands } from "@/data/brands";
import { PAIEMENTS, STATUTS } from "@/lib/admin/orders";
import { slugify } from "@/lib/slug";
import { getSupabaseEnv, PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/env";

type Supabase = Awaited<ReturnType<typeof createSessionClient>>;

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
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return generique;
  // Compte sans rôle (ni admin ni équipe) : refusé avec le même message générique, session effacée.
  const { data: ligne } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
  if (ligne?.role !== "admin" && ligne?.role !== "staff") {
    await supabase.auth.signOut();
    return generique;
  }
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
  revalidatePath("/boutique/[famille]", "page");
  revalidatePath("/marques/[slug]", "page");
  revalidatePath("/sitemap.xml");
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

type Valeurs = {
  name: string;
  description: string | null;
  brand: string | null;
  format: string | null;
  category_id: string;
  price_xof: number | null;
  old_price_xof: number | null;
  stock: number | null;
  badge: string | null;
  is_active: boolean;
};

/** Une marque déjà connue (liste du site ou base) garde son écriture : « la roche posay » → « La Roche-Posay ». */
async function marqueCanonique(supabase: Supabase, saisie: string | null): Promise<string | null> {
  if (!saisie) return null;
  const cle = slugify(saisie);
  if (!cle) return saisie;
  const connue = brands.find((b) => b.slug === cle);
  if (connue) return connue.name;
  const { data } = await supabase.from("products").select("brand").not("brand", "is", null).limit(5000);
  return data?.find((r) => r.brand && slugify(r.brand) === cle)?.brand ?? saisie;
}

/** Lit et valide les champs communs à la création et à la modification (toujours côté serveur). */
async function lireProduit(supabase: Supabase, formData: FormData): Promise<{ error: string } | { values: Valeurs }> {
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

  return {
    values: {
      name,
      description,
      brand: await marqueCanonique(supabase, brand),
      format,
      category_id: categoryId,
      price_xof: price,
      old_price_xof: oldPrice,
      stock,
      badge: badge === "" ? null : badge,
      is_active: formData.get("is_active") === "on",
    },
  };
}

export async function updateProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireRole("admin");

  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return { error: "Produit introuvable." };
  const lu = await lireProduit(supabase, formData);
  if ("error" in lu) return lu;

  const { data, error } = await supabase
    .from("products")
    .update({ ...lu.values, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("slug");
  if (error || !data || data.length === 0) return { error: "Enregistrement refusé. Reconnectez-vous puis réessayez." };

  rafraichirSite(data[0].slug);
  return { ok: "Modifications enregistrées. Elles sont visibles sur le site." };
}

/** Premier slug libre : <base>, <base>-2, <base>-3… (le slug ne change jamais ensuite : les adresses restent stables). */
async function slugLibre(supabase: Supabase, base: string): Promise<string> {
  const { data } = await supabase.from("products").select("slug").or(`slug.eq.${base},slug.like.${base}-%`).limit(1000);
  const pris = new Set((data ?? []).map((r) => r.slug as string));
  if (!pris.has(base)) return base;
  let n = 2;
  while (pris.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export async function createProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireRole("admin");

  const lu = await lireProduit(supabase, formData);
  if ("error" in lu) return lu;
  const base = slugify(lu.values.name);
  if (!base) return { error: "Le nom doit contenir au moins une lettre ou un chiffre." };

  const imageUrl = String(formData.get("image_url") ?? "");
  if (imageUrl && !photoValide(imageUrl)) return { error: "Adresse de photo refusée." };

  let cree: { id: string; slug: string } | null = null;
  for (let essai = 0; essai < 5 && !cree; essai++) {
    const slug = await slugLibre(supabase, base);
    const { data, error } = await supabase
      .from("products")
      .insert({
        ...lu.values,
        slug,
        legacy_id: null,
        to_verify: false,
        image_url: imageUrl || null,
        image_provisional: false,
        also_in: [],
        skin_type: [],
        hair_type: [],
        concern: [],
      })
      .select("id, slug")
      .single();
    if (data) cree = data as { id: string; slug: string };
    else if (error?.code !== "23505") return { error: "Création refusée. Reconnectez-vous puis réessayez." };
    // 23505 : slug pris entre-temps par une autre création, on recalcule.
  }
  if (!cree) return { error: "Création impossible pour le moment. Réessayez." };

  rafraichirSite(cree.slug);
  redirect(`/admin/produits/${cree.id}?cree=1`);
}

/** Adresse publique d'une photo envoyée dans notre bucket : products/<texte>-<horodatage>.webp|jpg. */
function photoValide(url: string): boolean {
  const env = getSupabaseEnv();
  if (!env) return false;
  const prefixe = `${env.url}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/products/`;
  return url.startsWith(prefixe) && /^[a-z0-9-]+-\d+\.(webp|jpg)$/.test(url.slice(prefixe.length));
}

/** Enregistre la photo déjà envoyée dans le bucket : image_url = URL publique, image_provisional = false. */
export async function setProductImage(id: string, url: string): Promise<ActionState> {
  const { supabase } = await requireRole("admin");
  if (!UUID.test(id) || !photoValide(url)) return { error: "Adresse de photo refusée." };
  const { data, error } = await supabase
    .from("products")
    .update({ image_url: url, image_provisional: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("slug");
  if (error || !data || data.length === 0) return { error: "Photo envoyée, mais l'enregistrement a échoué. Réessayez." };
  rafraichirSite(data[0].slug);
  return { ok: "Photo enregistrée." };
}

/** Statut, état et mode de paiement d'une commande (pas de suppression). */
export async function updateOrder(_: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireRole("admin", "staff");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const paymentStatus = String(formData.get("payment_status") ?? "");
  const paymentMethod = String(formData.get("payment_method") ?? "");
  if (!UUID.test(id)) return { error: "Commande introuvable." };
  if (!STATUTS.some((s) => s.id === status)) return { error: "Statut inconnu." };
  if (!PAIEMENTS.some((p) => p.id === paymentStatus)) return { error: "État de paiement inconnu." };
  if (!/^[a-z_]{2,30}$/.test(paymentMethod)) return { error: "Mode de paiement inconnu." };

  const { data, error } = await supabase
    .from("orders")
    .update({ status, payment_status: paymentStatus, payment_method: paymentMethod, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error || !data || data.length === 0) return { error: "Enregistrement refusé. Reconnectez-vous puis réessayez." };
  revalidatePath("/admin", "layout");
  return { ok: "Commande mise à jour." };
}
