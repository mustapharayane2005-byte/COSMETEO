import Link from "next/link";
import { notFound } from "next/navigation";
import PhotoUploader from "@/components/admin/PhotoUploader";
import ProductForm from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin/auth";

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditProductPage({ params }: Props) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [prod, cats] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, slug, description, brand, format, category_id, price_xof, old_price_xof, stock, badge, is_active, image_url, image_provisional")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, name").order("name"),
  ]);
  if (!prod.data) notFound();
  const p = prod.data;

  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <Link href="/admin" className="underline underline-offset-4">
          ← Tous les produits
        </Link>
      </nav>
      <h1 className="font-display text-2xl md:text-3xl">{p.name}</h1>
      <div className="mt-6 grid gap-6 md:grid-cols-[320px_1fr] md:items-start">
        <PhotoUploader productId={p.id} slug={p.slug} imageUrl={p.image_url} provisional={p.image_provisional === true} />
        <ProductForm
          categories={(cats.data ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))}
          product={{
            id: p.id,
            name: p.name,
            description: p.description ?? "",
            brand: p.brand ?? "",
            format: p.format ?? "",
            category_id: p.category_id ?? "",
            price: p.price_xof == null ? "" : String(p.price_xof),
            old_price: p.old_price_xof == null ? "" : String(p.old_price_xof),
            stock: p.stock == null ? "" : String(p.stock),
            badge: p.badge ?? "",
            is_active: p.is_active,
          }}
        />
      </div>
    </>
  );
}
