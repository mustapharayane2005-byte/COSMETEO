import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { COLONNES_LISTE, correspond, dateCommande, numeroInternational, type OrderRow } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/format";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

type Client = { cle: string; nom: string; phone: string; commandes: number; depense: number; derniere: string };

export default async function ClientsPage({ searchParams }: Props) {
  const { supabase } = await requireAdmin();
  const q = (([] as (string | undefined)[]).concat((await searchParams).q)[0] ?? "").trim().slice(0, 80);

  const { data, error } = await supabase.from("orders").select(COLONNES_LISTE).order("created_at", { ascending: false }).limit(5000);
  if (error) return <p role="alert" className="rounded-2xl bg-white p-6 text-[#b3261e]">Lecture des clients impossible. Reconnectez-vous puis réessayez.</p>;

  // Regroupement par numéro de téléphone (format international). Commandes triées de la plus récente à la plus ancienne :
  // la première rencontrée donne le nom et la date de dernière commande. Les commandes annulées ne comptent pas dans le total dépensé.
  const parCle = new Map<string, Client>();
  for (const o of (data ?? []) as OrderRow[]) {
    const cle = numeroInternational(o.phone);
    const c = parCle.get(cle) ?? { cle, nom: o.customer_name, phone: o.phone, commandes: 0, depense: 0, derniere: o.created_at };
    c.commandes += 1;
    if (o.status !== "cancelled") c.depense += o.total_xof;
    parCle.set(cle, c);
  }
  const liste = [...parCle.values()].filter((c) => correspond(c.nom, c.phone, q));

  return (
    <>
      <h1 className="font-display text-2xl md:text-3xl">Clients</h1>
      <form action="/admin/clients" className="mt-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} type="search" placeholder="Nom ou téléphone" aria-label="Rechercher un client" className="min-h-12 min-w-0 flex-1 rounded-xl border border-[#d8d2c8] bg-white px-4 text-base" />
        <button type="submit" className="min-h-12 rounded-xl bg-[#173c32] px-5 font-semibold text-white">
          Chercher
        </button>
      </form>
      <p className="mt-4 text-sm text-[#5b564e]">
        {liste.length} client{liste.length > 1 ? "s" : ""} · total dépensé hors commandes annulées
      </p>

      {liste.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-[#5b564e]">Aucun client ne correspond.</p>
      ) : (
        <>
          <ul className="mt-3 grid gap-3 md:hidden">
            {liste.map((c) => (
              <li key={c.cle}>
                <Link href={`/admin/clients/${c.cle}`} className="block rounded-2xl bg-white p-4 shadow-sm active:bg-[#f1ede6]">
                  <span className="block font-medium">{c.nom}</span>
                  <span className="block text-sm text-[#5b564e]">{c.phone}</span>
                  <span className="mt-2 flex items-center justify-between gap-3 text-sm">
                    <span>
                      {c.commandes} commande{c.commandes > 1 ? "s" : ""} · <strong>{formatPrice(c.depense)}</strong>
                    </span>
                    <span className="text-[#5b564e]">{dateCommande(c.derniere)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 hidden overflow-hidden rounded-2xl bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ede8e0] bg-[#faf8f4] text-xs uppercase tracking-wide text-[#5b564e]">
                <tr>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Téléphone</th>
                  <th className="px-4 py-3 font-medium">Commandes</th>
                  <th className="px-4 py-3 font-medium">Total dépensé</th>
                  <th className="px-4 py-3 font-medium">Dernière commande</th>
                </tr>
              </thead>
              <tbody>
                {liste.map((c) => (
                  <tr key={c.cle} className="border-b border-[#f1ede6] last:border-0 hover:bg-[#faf8f4]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/clients/${c.cle}`} className="font-medium underline-offset-4 hover:underline">
                        {c.nom}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{c.phone}</td>
                    <td className="px-4 py-3">{c.commandes}</td>
                    <td className="px-4 py-3">{formatPrice(c.depense)}</td>
                    <td className="px-4 py-3">{dateCommande(c.derniere)}</td>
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
