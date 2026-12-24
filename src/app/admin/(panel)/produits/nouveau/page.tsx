import Link from "next/link";
import NewProduct from "@/components/admin/NewProduct";
import { requireRole } from "@/lib/admin/auth";
import { listeMarques } from "@/lib/admin/brands";

export default async function NewProductPage() {
  const { supabase } = await requireRole("admin");
  const [cats, brands] = await Promise.all([supabase.from("categories").select("id, name").order("name"), listeMarques(supabase)]);
  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <Link href="/admin" className="underline underline-offset-4">
          ← Tous les produits
        </Link>
      </nav>
      <h1 className="font-display text-2xl md:text-3xl">Ajouter un produit</h1>
      <NewProduct categories={(cats.data ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))} brands={brands} />
    </>
  );
}
