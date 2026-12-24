import { categories } from "@/data/categories";
import type { Colonne } from "@/data/taxonomie";
import { createCatalogueClient } from "@/lib/supabase/server";
import raw from "./products.json";

/** Un produit sous la forme de src/data/products.json (colonne `stock` : « disponible » ou « indisponible »). */
export type CatalogueEntry = {
  /** Identifiant (uuid) de la ligne Supabase ; absent dans le repli products.json. */
  uuid?: string;
  id: string;
  slug: string;
  name: string;
  brand: string;
  famille: string;
  aussiDans: string[];
  format?: string;
  price?: number;
  oldPrice?: number;
  stock: string;
  description?: string;
  image?: string;
  badge?: string;
  tags?: Partial<Record<Colonne, string[]>>;
  tagsAVerifier?: boolean;
};

type CategoryRow = { id: string; slug: string };
type ProductRow = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price_xof: number | null;
  old_price_xof: number | null;
  image_url: string | null;
  stock: number | null;
  legacy_id: string | null;
  brand: string | null;
  format: string | null;
  badge: string | null;
  sub_category: string[] | string | null;
  also_in: string[] | null;
  skin_type: string[] | null;
  hair_type: string[] | null;
  concern: string[] | null;
  to_verify: boolean | null;
};

/** Tableau Postgres (ou texte « a|b ») → liste sans vides. */
const liste = (v: string[] | string | null | undefined): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split("|") : []).map((s) => s.trim()).filter(Boolean);

/** Photo actuelle du site (products.json), utilisée tant que la base n'a pas d'image_url. */
const imageActuelle = new Map((raw as CatalogueEntry[]).map((e) => [e.slug, e.image]));

const ordreFamille = new Map(categories.map((c, i) => [c.slug, i]));
const cmp = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" });

/** Ligne Supabase → objet identique à une entrée de products.json. Null si la catégorie est inconnue du site. */
function toEntry(r: ProductRow, slugParCategorie: Map<string, string>): CatalogueEntry | null {
  const famille = r.category_id ? slugParCategorie.get(r.category_id) : undefined;
  if (!famille || !ordreFamille.has(famille)) return null;
  const tags: CatalogueEntry["tags"] = {};
  const poser = (colonne: Colonne, valeurs: string[]) => {
    if (valeurs.length) tags[colonne] = valeurs;
  };
  poser("sous_categorie", liste(r.sub_category));
  poser("type_peau", liste(r.skin_type));
  poser("type_cheveux", liste(r.hair_type));
  poser("preoccupation", liste(r.concern));
  const aTags = Object.keys(tags).length > 0;
  return {
    uuid: r.id,
    id: r.legacy_id ?? r.id,
    slug: r.slug,
    name: r.name,
    brand: r.brand ?? "",
    famille,
    aussiDans: liste(r.also_in).filter((s) => s !== famille),
    ...(r.format && { format: r.format }),
    ...(r.price_xof != null && { price: r.price_xof }),
    ...(r.old_price_xof != null && { oldPrice: r.old_price_xof }),
    stock: r.stock === 0 ? "indisponible" : "disponible",
    ...(r.description && { description: r.description }),
    ...((r.image_url ?? imageActuelle.get(r.slug)) && { image: (r.image_url ?? imageActuelle.get(r.slug))! }),
    ...(r.badge && { badge: r.badge }),
    ...(aTags && { tags }),
    ...(r.to_verify && aTags && { tagsAVerifier: true }),
  };
}

/**
 * Lit categories et products (is_active = true) dans Supabase.
 * Renvoie null (→ repli sur products.json) si les variables manquent, si Supabase répond par une erreur
 * ou si aucun produit n'est exploitable : le site ne s'affiche jamais vide.
 */
export async function fetchCatalogueEntries(): Promise<CatalogueEntry[] | null> {
  try {
    const supabase = createCatalogueClient();
    if (!supabase) return null;
    const [cats, prods] = await Promise.all([
      supabase.from("categories").select("id, slug"),
      supabase.from("products").select("*").eq("is_active", true).limit(5000),
    ]);
    if (cats.error || prods.error || !cats.data || !prods.data) return null;
    const slugParCategorie = new Map((cats.data as CategoryRow[]).map((c) => [c.id, c.slug]));
    const entries = (prods.data as ProductRow[])
      .map((r) => toEntry(r, slugParCategorie))
      .filter((e): e is CatalogueEntry => e !== null)
      // Même ordre que products.json : famille (ordre de la boutique), marque, nom.
      .sort((a, b) => ordreFamille.get(a.famille)! - ordreFamille.get(b.famille)! || cmp(a.brand, b.brand) || cmp(a.name, b.name));
    return entries.length > 0 ? entries : null;
  } catch {
    return null;
  }
}
