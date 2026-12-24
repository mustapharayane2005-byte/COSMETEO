import { cache } from "react";
import type { Badge, Brand, Product } from "@/types/catalog";
import { besoins } from "@/data/besoins";
import { brands } from "@/data/brands";
import { categories } from "@/data/categories";
import { fetchCatalogueEntries, type CatalogueEntry } from "@/data/catalogue-db";
import { slugify } from "@/lib/slug";
import raw from "./products.json";

/**
 * Catalogue. Source : la base Supabase (tables categories et products, lecture publique, renouvelée toutes les 60 s).
 * Repli : products.json (généré depuis products.csv par `npm run catalogue`) si les variables Supabase manquent,
 * si Supabase répond par une erreur ou si la base est vide. Ne pas coder de produit ici.
 */
const toBadge = (label?: string): Badge | undefined => {
  if (!label) return undefined;
  const n = label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const kind = n.includes("nouv") ? "new" : n.includes("promo") || n.includes("%") ? "promo" : n.includes("cadeau") ? "gift" : n.includes("top vente") ? "top" : "highlight";
  return { label, kind };
};

const toProduct = (e: CatalogueEntry): Product => ({
  uuid: e.uuid,
  id: e.id,
  slug: e.slug,
  name: e.name,
  // Règle : un accessoire n'a jamais de marque (ni carte, ni fiche, ni liste de marques).
  brand: e.famille === "accessoires" ? "" : e.brand,
  famille: e.famille,
  aussiDans: e.aussiDans,
  format: e.format,
  price: e.price,
  oldPrice: e.oldPrice,
  badge: toBadge(e.badge),
  tags: e.tags,
  tagsAVerifier: e.tagsAVerifier,
  images: e.image ? [e.image] : [],
  description: e.description,
  inStock: e.stock !== "indisponible",
  art: "bottle",
  tone: "sage",
});

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const avecPhoto = (p: Product) => p.images.length > 0;

/** Un produit est dans sa famille principale ET dans celles de `aussiDans`. */
export const inFamille = (p: Product, famille: string) => p.famille === famille || p.aussiDans.includes(famille);

/** Cheveux et Bébé & Enfant restent toujours en place (bannière, cercles, menu, filtres) : leurs produits arriveront plus tard. */
const famillesToujoursVisibles = ["cheveux", "bebe-enfant"];

/** Toutes les listes et recherches du catalogue, calculées sur une liste de produits. */
function buildCatalogue(products: Product[], fromDatabase: boolean) {
  const promoProducts = products.filter((p) => p.oldPrice);

  /**
   * Nouveautés : produits marqués « Nouveau » dans le catalogue (colonne badge) ; sinon, faute de badge,
   * les 8 derniers produits ajoutés au catalogue (ids les plus élevés) qui ont une photo.
   */
  const newProducts = (() => {
    const marked = products.filter((p) => p.badge?.kind === "new" && avecPhoto(p));
    return marked.length > 0 ? marked : [...products.filter(avecPhoto)].sort((a, b) => b.id!.localeCompare(a.id!)).slice(0, 8);
  })();

  /**
   * Produits phares (accueil) : uniquement des produits avec photo, ceux qui ont un prix d'abord.
   * Le catalogue ne contient aucune donnée de ventes : la sélection suit l'ordre du catalogue.
   */
  const bestSellers = [...products.filter(avecPhoto)].sort((a, b) => Number(b.price != null) - Number(a.price != null)).slice(0, 12);

  /** Badges « Top vente » et « Cadeau » (champ badge du catalogue) : alimentent les rubriques du menu, masquées tant qu'aucun produit ne les porte. */
  const badgeIs = (p: Product, mot: string) => norm(p.badge?.label ?? "").includes(mot);
  const topVentesProducts = products.filter((p) => badgeIs(p, "top vente"));
  const cadeauxProducts = products.filter((p) => badgeIs(p, "cadeau"));

  const getProduct = (slug: string) => products.find((p) => p.slug === slug);
  const byFamille = (famille: string) => products.filter((p) => inFamille(p, famille));

  /** Familles, besoins et marques qui ont au moins un produit : seuls ceux-là sont proposés dans la navigation. */
  const familleVisible = (slug: string) => famillesToujoursVisibles.includes(slug) || byFamille(slug).length > 0;
  const famillesAvecProduits = categories.filter((c) => familleVisible(c.slug));
  const besoinsAvecProduits = besoins.filter((b) => products.some((p) => p.besoins?.includes(b.slug)));
  const brandCount = (name: string) => products.filter((p) => p.famille !== "accessoires" && p.brand === name).length;
  // Marques de la liste du site + marques saisies dans l'admin qui n'y figurent pas encore (page marque créée automatiquement).
  const slugsConnus = new Set(brands.map((b) => b.slug));
  const nomsAjoutes = [...new Set(products.filter((p) => p.famille !== "accessoires" && p.brand).map((p) => p.brand))].filter((n) => !slugsConnus.has(slugify(n)));
  const marquesAjoutees: Brand[] = nomsAjoutes.map((name) => ({ id: slugify(name), slug: slugify(name), name, confirmed: true, types: [], featured: false, wordmark: "serif" }));
  const allBrands = [...brands, ...marquesAjoutees];
  const brandsAZ = [...allBrands].sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
  const getBrand = (slug: string) => allBrands.find((b) => b.slug === slug);
  const brandsAvecProduits = allBrands.filter((b) => brandCount(b.name) > 0);

  /** Lien de menu ou de pied de page : masqué tant que la page qu'il ouvre n'a aucun produit. */
  const lienVisible = (href: string) => {
    if (href === "/promotions") return promoProducts.length > 0;
    if (href === "/nouveautes") return newProducts.length > 0;
    if (href === "/top-ventes") return topVentesProducts.length > 0;
    if (href === "/cadeaux") return cadeauxProducts.length > 0;
    const fam = href.match(/^\/boutique\/([^/]+)$/)?.[1];
    return fam ? familleVisible(fam) : true;
  };

  /** « Vous aimerez aussi » : liste explicite, sinon produits de la même famille, sinon des autres familles où le produit figure. */
  const getRelated = (p: Product) =>
    (p.relatedSlugs
      ? p.relatedSlugs.map(getProduct).filter((x): x is Product => Boolean(x))
      : [p.famille, ...p.aussiDans]
          .map((f) => byFamille(f).filter((x) => x.slug !== p.slug))
          .find((liste) => liste.length > 0) ?? []
    ).slice(0, 8);

  /** Recherche simple : nom, marque, catégorie(s). Tous les mots doivent être trouvés. */
  const searchProducts = (query: string): Product[] => {
    const words = norm(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return products.filter((p) => {
      const noms = [p.famille, ...p.aussiDans].map((slug) => categories.find((c) => c.slug === slug)?.name ?? slug);
      const hay = norm([p.name, p.brand, ...noms].join(" "));
      return words.every((w) => hay.includes(w));
    });
  };

  return {
    /** Vrai si le catalogue vient de Supabase (produits avec identifiant) ; faux pour le repli products.json. La commande en dépend. */
    fromDatabase,
    allProducts: products,
    promoProducts,
    newProducts,
    bestSellers,
    topVentesProducts,
    cadeauxProducts,
    getProduct,
    byFamille,
    familleVisible,
    famillesAvecProduits,
    besoinsAvecProduits,
    brandCount,
    allBrands,
    brandsAZ,
    getBrand,
    brandsAvecProduits,
    lienVisible,
    getRelated,
    searchProducts,
  };
}

export type Catalogue = ReturnType<typeof buildCatalogue>;

/**
 * Catalogue du site : à appeler (await) dans les pages, composants serveur, sitemap.
 * Mémorisé le temps d'un rendu ; les lectures Supabase sont renouvelées toutes les 60 s.
 */
export const getCatalogue = cache(async (): Promise<Catalogue> => {
  const depuisBase = await fetchCatalogueEntries();
  const entries = depuisBase ?? (raw as CatalogueEntry[]);
  // Une marque saisie avec une autre casse ou ponctuation (« la roche posay ») reprend l'écriture de la liste du site.
  const nomParSlug = new Map(brands.map((b) => [b.slug, b.name]));
  return buildCatalogue(
    entries.map((e) => toProduct({ ...e, brand: nomParSlug.get(slugify(e.brand)) ?? e.brand })),
    depuisBase !== null,
  );
});
