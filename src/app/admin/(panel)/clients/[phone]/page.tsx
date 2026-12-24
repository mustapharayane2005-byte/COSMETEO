import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/admin/auth";
import { lirePages } from "@/lib/admin/data";
import { COLONNES_LISTE, compteDansCA, dateCommande, numeroInternational, statutClasse, statutLabel, type OrderRow } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/format";

type Props = { params: Promise<{ phone: string }> };

export default async function ClientPage({ params }: Props) {
  const { supabase } = await requireRole("admin", "staff");
  const { phone } = await params;
  if (!/^\d{6,15}$/.test(phone)) notFound();

  let toutes: OrderRow[];
  try {
    toutes = await lirePages<OrderRow>((a, b) => supabase.from("orders").select(COLONNES_LISTE).order("created_at", { ascending: false }).order("id").range(a, b));
  } catch {
    notFound();
  }
  const commandes = toutes.filter((o) => numeroInternational(o.phone) === phone);
  if (commandes.length === 0) notFound();

  const depense = commandes.filter(compteDansCA).reduce((n, o) => n + o.total_xof, 0);
  const bouton = "flex min-h-12 flex-1 items-center justify-center rounded-full px-5 text-base font-semibold";

  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <Link href="/admin/clients" className="underline underline-offset-4">
          ← Tous les clients
        </Link>
      </nav>
      <h1 className="font-display text-2xl md:text-3xl">{commandes[0].customer_name}</h1>
      <p className="mt-1 text-[#5b564e]">{commandes[0].phone}</p>
      <p className="mt-1 text-sm">
        {commandes.length} commande{commandes.length > 1 ? "s" : ""} · {formatPrice(depense)} dépensés (hors annulées, remboursées ou échouées)
      </p>
      <div className="mt-4 flex max-w-sm gap-3">
        <a href={`tel:+${phone}`} className={`${bouton} bg-[#173c32] text-white`}>
          Appeler
        </a>
        <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" className={`${bouton} border border-[#173c32] text-[#173c32]`}>
          WhatsApp
        </a>
      </div>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Historique</h2>
      <ul className="mt-3 grid gap-3">
        {commandes.map((o) => (
          <li key={o.id}>
            <Link href={`/admin/commandes/${o.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-[#f1ede6]">
              <span>
                <span className="block font-semibold">N° {o.order_number}</span>
                <span className="block text-sm text-[#5b564e]">{dateCommande(o.created_at)}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{formatPrice(o.total_xof)}</span>
                <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statutClasse(o.status)}`}>{statutLabel(o.status)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
