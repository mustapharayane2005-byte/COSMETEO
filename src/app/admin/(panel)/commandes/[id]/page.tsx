import Link from "next/link";
import { notFound } from "next/navigation";
import OrderForm from "@/components/admin/OrderForm";
import { requireRole } from "@/lib/admin/auth";
import { dateCommande, numeroInternational, statutClasse, statutLabel, type OrderRow } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Item = { id: string; product_name: string; unit_price_xof: number; quantity: number };

export default async function CommandePage({ params }: Props) {
  const { supabase } = await requireRole("admin", "staff");
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [cmd, lignes] = await Promise.all([
    supabase.from("orders").select("id, order_number, customer_name, phone, email, address, notes, status, payment_method, payment_status, total_xof, created_at").eq("id", id).maybeSingle(),
    supabase.from("order_items").select("id, product_name, unit_price_xof, quantity").eq("order_id", id),
  ]);
  if (!cmd.data) notFound();
  const o = cmd.data as OrderRow;
  const items = (lignes.data ?? []) as Item[];
  const intl = numeroInternational(o.phone);
  const bouton = "flex min-h-12 flex-1 items-center justify-center rounded-full px-5 text-base font-semibold";

  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <Link href="/admin/commandes" className="underline underline-offset-4">
          ← Toutes les commandes
        </Link>
      </nav>
      <h1 className="flex flex-wrap items-center gap-3 font-display text-2xl md:text-3xl">
        Commande {o.order_number}
        <span className={`rounded-full px-3 py-1 font-ui text-sm font-medium ${statutClasse(o.status)}`}>{statutLabel(o.status)}</span>
      </h1>
      <p className="mt-1 text-sm text-[#5b564e]">{dateCommande(o.created_at)}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_340px] md:items-start">
        <div className="grid gap-6">
          <section className="rounded-2xl bg-white p-5 shadow-sm" aria-label="Client">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Client</h2>
            <p className="mt-2 text-lg font-medium">{o.customer_name}</p>
            <p className="mt-1">{o.phone}</p>
            {o.email && <p className="text-sm text-[#5b564e]">{o.email}</p>}
            <div className="mt-4 flex gap-3">
              <a href={`tel:+${intl}`} className={`${bouton} bg-[#173c32] text-white`}>
                Appeler
              </a>
              <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener noreferrer" className={`${bouton} border border-[#173c32] text-[#173c32]`}>
                WhatsApp
              </a>
            </div>
            <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Adresse de livraison</h2>
            <p className="mt-2 whitespace-pre-line">{o.address || "—"}</p>
            {o.notes && (
              <>
                <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Note du client</h2>
                <p className="mt-2 whitespace-pre-line">{o.notes}</p>
              </>
            )}
            <p className="mt-6 text-sm">
              <Link href={`/admin/clients/${intl}`} className="underline underline-offset-4">
                Voir l&apos;historique de ce client
              </Link>
            </p>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm" aria-label="Produits commandés">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Produits</h2>
            <ul className="mt-2 divide-y divide-[#f1ede6]">
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-3">
                  <span>
                    {i.quantity} × {i.product_name}
                    <span className="block text-xs text-[#5b564e]">{formatPrice(i.unit_price_xof)} l&apos;unité</span>
                  </span>
                  <span className="shrink-0 font-medium">{formatPrice(i.unit_price_xof * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-baseline justify-between border-t border-[#ede8e0] pt-3">
              <span className="font-semibold uppercase">Total</span>
              <span className="text-xl font-semibold">{formatPrice(o.total_xof)}</span>
            </p>
          </section>
        </div>

        <OrderForm id={o.id} status={o.status} paymentStatus={o.payment_status} paymentMethod={o.payment_method ?? "a_confirmer"} />
      </div>
    </>
  );
}
