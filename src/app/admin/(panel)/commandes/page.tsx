import Link from "next/link";
import { requireRole } from "@/lib/admin/auth";
import { lirePages } from "@/lib/admin/data";
import { COLONNES_LISTE, correspond, dateCommande, statutClasse, statutLabel, STATUTS, type OrderRow } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/format";

type Props = { searchParams: Promise<{ q?: string | string[]; f?: string | string[] }> };
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function CommandesPage({ searchParams }: Props) {
  const { supabase } = await requireRole("admin", "staff");
  const sp = await searchParams;
  const q = un(sp.q).trim().slice(0, 80);
  const f = STATUTS.some((s) => s.id === un(sp.f)) ? un(sp.f) : "tous";

  let toutes: OrderRow[];
  try {
    toutes = await lirePages<OrderRow>((a, b) => supabase.from("orders").select(COLONNES_LISTE).order("created_at", { ascending: false }).order("id").range(a, b));
  } catch {
    return <p role="alert" className="rounded-2xl bg-white p-6 text-[#b3261e]">Lecture des commandes impossible. Reconnectez-vous puis réessayez.</p>;
  }

  const liste = toutes.filter((o) => (f === "tous" || o.status === f) && correspond(o.customer_name, o.phone, q));
  const compte = (id: string) => toutes.filter((o) => o.status === id).length;
  const lien = (filtre: string) => `/admin/commandes?${new URLSearchParams({ ...(q && { q }), ...(filtre !== "tous" && { f: filtre }) }).toString()}`;

  return (
    <>
      <h1 className="font-display text-2xl md:text-3xl">Commandes</h1>

      <form action="/admin/commandes" className="mt-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} type="search" placeholder="Nom ou téléphone" aria-label="Rechercher une commande" className="min-h-12 min-w-0 flex-1 rounded-xl border border-[#d8d2c8] bg-white px-4 text-base" />
        {f !== "tous" && <input type="hidden" name="f" value={f} />}
        <button type="submit" className="min-h-12 rounded-xl bg-[#173c32] px-5 font-semibold text-white">
          Chercher
        </button>
      </form>

      <nav aria-label="Filtrer par statut" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {[{ id: "tous", label: "Toutes", n: toutes.length }, ...STATUTS.map((s) => ({ id: s.id as string, label: s.label, n: compte(s.id) }))].map((x) => (
          <Link key={x.id} href={lien(x.id)} aria-current={f === x.id ? "true" : undefined} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${f === x.id ? "border-[#173c32] bg-[#173c32] text-white" : "border-[#d8d2c8] bg-white"}`}>
            {x.label} ({x.n})
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-sm text-[#5b564e]">
        {liste.length} commande{liste.length > 1 ? "s" : ""}
      </p>

      {liste.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-[#5b564e]">Aucune commande ne correspond.</p>
      ) : (
        <>
          <ul className="mt-3 grid gap-3 md:hidden">
            {liste.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/commandes/${o.id}`} className="block rounded-2xl bg-white p-4 shadow-sm active:bg-[#f1ede6]">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold">N° {o.order_number}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statutClasse(o.status)}`}>{statutLabel(o.status)}</span>
                  </span>
                  <span className="mt-1 block font-medium">{o.customer_name}</span>
                  <span className="block text-sm text-[#5b564e]">{o.phone}</span>
                  <span className="mt-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold">{formatPrice(o.total_xof)}</span>
                    <span className="text-[#5b564e]">{dateCommande(o.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-3 hidden overflow-hidden rounded-2xl bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ede8e0] bg-[#faf8f4] text-xs uppercase tracking-wide text-[#5b564e]">
                <tr>
                  <th className="px-4 py-3 font-medium">N°</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Téléphone</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {liste.map((o) => (
                  <tr key={o.id} className="border-b border-[#f1ede6] last:border-0 hover:bg-[#faf8f4]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/commandes/${o.id}`} className="font-semibold underline-offset-4 hover:underline">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{o.customer_name}</td>
                    <td className="px-4 py-3">{o.phone}</td>
                    <td className="px-4 py-3">{formatPrice(o.total_xof)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statutClasse(o.status)}`}>{statutLabel(o.status)}</span>
                    </td>
                    <td className="px-4 py-3">{dateCommande(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
