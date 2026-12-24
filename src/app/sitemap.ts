import type { MetadataRoute } from "next";
import { categories } from "@/data/categories";
import { articles } from "@/data/conseils";
import { cadeauxActif } from "@/data/noel";
import { getCatalogue } from "@/data/products";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmeteo.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { allProducts, besoinsAvecProduits, brandsAvecProduits, byFamille, familleVisible, lienVisible } = await getCatalogue();
  // Pages sans produit (familles, sous-catégories, besoins, marques, promotions…) : absentes du plan du site.
  const pages: string[] = ["", "/boutique", "/nouveautes", "/promotions", "/marques", "/conseils", "/a-propos", "/contact", "/livraison"].filter(lienVisible);
  // /cadeaux : seulement pendant Noël et s'il y a au moins un produit « Cadeau »
  if (await cadeauxActif()) pages.push("/cadeaux");
  const urls = [
    ...pages,
    ...categories.flatMap((c) => [
      ...(familleVisible(c.slug) ? [`/boutique/${c.slug}`] : []),
      ...c.sousCategories
        .filter((s) => byFamille(c.slug).some((p) => p.sousCategorie === s.slug))
        .map((s) => `/boutique/${c.slug}/${s.slug}`),
    ]),
    ...besoinsAvecProduits.map((b) => `/besoins/${b.slug}`),
    ...brandsAvecProduits.map((b) => `/marques/${b.slug}`),
    ...articles.map((a) => `/conseils/${a.slug}`),
    ...allProducts.map((p) => `/produit/${p.slug}`),
  ];
  return urls.map((u) => ({ url: `${base}${u}` }));
}
