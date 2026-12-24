import type { Metadata } from "next";
import CatalogPage from "@/components/CatalogPage";
import { getCatalogue } from "@/data/products";

export const metadata: Metadata = { title: "Nouveautés" };

export default async function NewArrivalsPage() {
  const { newProducts } = await getCatalogue();
  return <CatalogPage title="Nouveautés" intro="Les dernières arrivées en boutique." products={newProducts} />;
}
