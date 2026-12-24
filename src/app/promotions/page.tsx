import type { Metadata } from "next";
import CatalogPage from "@/components/CatalogPage";
import { getCatalogue } from "@/data/products";

export const metadata: Metadata = { title: "Promotions" };

export default async function PromotionsPage() {
  const { promoProducts } = await getCatalogue();
  return (
    <CatalogPage title="Promotions" intro="Une sélection de produits à prix doux." products={promoProducts} />
  );
}
