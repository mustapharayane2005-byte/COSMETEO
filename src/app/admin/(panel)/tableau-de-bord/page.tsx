import Link from "next/link";
import PeriodeCustom from "@/components/admin/PeriodeCustom";
import { requireRole } from "@/lib/admin/auth";
import { lirePages } from "@/lib/admin/data";
import { numeroInternational, statutClasse, STATUTS } from "@/lib/admin/orders";
import { ilYa24h, jourFr, PRESETS, resoudrePeriode } from "@/lib/admin/periode";
import { calculerStats, type CommandeStat, type ProduitStat } from "@/lib/admin/stats";
import { formatPrice } from "@/lib/format";

type Props = { searchParams: Promise<{ p?: string; debut?: string; fin?: string }> };

const carte = "rounded-2xl bg-white p-4 shadow-sm";

function Chiffre({ label, valeur, aide }: { label: string; valeur: string; aide?: string }) {
  return (
    <li className={carte}>
      <p className="text-2xl font-semibold">{valeur}</p>
      <p className="text-sm text-[#5b564e]">{label}</p>
      {aide && <p className="mt-1 text-xs text-[#5b564e]">{aide}</p>}
    </li>
  );
}

export default async function TableauDeBordPage({ searchParams }: Props) {
  const { supabase } = await requireRole("admin");
  const periode = resoudrePeriode(await searchParams);
  const il24h = ilYa24h();

  // Requêtes en parallèle, colonnes utiles seulement.
  let commandes: CommandeStat[];
  let avant: { phone: string }[];
  let produits: ProduitStat[];
  let anciennes: number | null;
  try {
    const [c, a, p, n] = await Promise.all([
      lirePages<CommandeStat>((x, y) =>
        supabase
          .from("orders")
          .select("phone, status, payment_status, total_xof, created_at, order_items(product_id, product_name, quantity, unit_price_xof)")
          .gte("created_at", periode.debutISO)
          .lt("created_at", periode.finISO)
          .order("created_at")
          .order("id")
          .range(x, y),
      ),
      lirePages<{ phone: string }>((x, y) => supabase.from("orders").select("phone").lt("created_at", periode.debutISO).neq("status", "cancelled").not("payment_status", "in", "(refunded,failed)").order("created_at").order("id").range(x, y)),
      lirePages<ProduitStat>((x, y) => supabase.from("products").select("id, name, brand, price_xof, stock, is_active").order("name").order("id").range(x, y)),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new").lt("created_at", il24h),
    ]);
    commandes = c;
    avant = a;
    produits = p;
    anciennes = n.count;
  } catch {
    return (
      <p role="alert" className="rounded-2xl bg-white p-6 text-[#b3261e]">
        Lecture des données impossible. Reconnectez-vous puis réessayez.
      </p>
    );
  }

  const s = calculerStats(commandes, new Set(avant.map((o) => numeroInternational(o.phone))), produits, periode);
  const sansPrix = produits.filter((x) => x.is_active && x.price_xof == null).length;
  const ruptures = produits.filter((x) => x.is_active && x.stock === 0).length;
  const alertes = [
    sansPrix > 0 && { texte: `${sansPrix} produit${sansPrix > 1 ? "s" : ""} visible${sansPrix > 1 ? "s" : ""} sans prix`, href: "/admin?f=sans-prix" },
    ruptures > 0 && { texte: `${ruptures} produit${ruptures > 1 ? "s" : ""} en rupture`, href: "/admin?f=rupture" },
    (anciennes ?? 0) > 0 && { texte: `${anciennes} commande${(anciennes ?? 0) > 1 ? "s" : ""} « Nouvelle » depuis plus de 24 h`, href: "/admin/commandes?f=new" },
  ].filter(Boolean) as { texte: string; href: string }[];

  const maxJour = Math.max(1, ...s.parJour.map((j) => j.ca));
  const exportPeriode = `p=perso&debut=${periode.debut}&fin=${periode.fin}`;
  const lienExport = "flex min-h-12 items-center justify-center rounded-full border border-[#173c32] px-5 text-sm font-semibold text-[#173c32]";

  return (
    <>
      <h1 className="font-display text-2xl md:text-3xl">Tableau de bord</h1>
      <p className="mt-1 text-sm text-[#5b564e]">Période : {periode.libelle} (heure de Porto-Novo)</p>

      <nav aria-label="Période" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {PRESETS.map((x) => (
          <Link
            key={x.id}
            href={x.id === "perso" ? `/admin/tableau-de-bord?${new URLSearchParams({ p: "perso", debut: periode.debut, fin: periode.fin })}` : `/admin/tableau-de-bord?p=${x.id}`}
            aria-current={periode.id === x.id ? "true" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${periode.id === x.id ? "border-[#173c32] bg-[#173c32] text-white" : "border-[#d8d2c8] bg-white"}`}
          >
            {x.label}
          </Link>
        ))}
      </nav>
      {periode.id === "perso" && <PeriodeCustom debut={periode.debut} fin={periode.fin} actif />}

      {alertes.length > 0 && (
        <ul aria-label="À surveiller" className="mt-4 grid gap-2">
          {alertes.map((a) => (
            <li key={a.texte}>
              <Link href={a.href} className="flex items-center justify-between gap-3 rounded-xl bg-[#fff8e8] px-4 py-2.5 text-sm text-[#8a5a00]">
                <span>{a.texte}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Chiffre label="Commandes" valeur={String(s.nbCommandes)} aide={s.nbAnnulees > 0 ? `dont ${s.nbAnnulees} annulée${s.nbAnnulees > 1 ? "s" : ""}` : undefined} />
        <Chiffre label="Chiffre d'affaires" valeur={formatPrice(s.ca)} aide="hors annulées, remboursées et échouées" />
        <Chiffre label="Payé" valeur={formatPrice(s.paye)} />
        <Chiffre label="À encaisser" valeur={formatPrice(s.aEncaisser)} />
        <Chiffre label="Panier moyen" valeur={s.panierMoyen == null ? "—" : formatPrice(s.panierMoyen)} />
        <Chiffre label="Nouveaux clients" valeur={String(s.nouveaux)} aide="premier achat sur la période" />
        <Chiffre label="Clients récurrents" valeur={String(s.recurrents)} aide="avaient déjà acheté avant" />
      </ul>

      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 rounded-xl bg-white px-4 py-3 text-sm shadow-sm">
        <span className="font-medium">Remboursées / échouées (hors chiffre d&apos;affaires)</span>
        <span>
          <strong>{s.remboursees.n}</strong> commande{s.remboursees.n > 1 ? "s" : ""} · <strong>{formatPrice(s.remboursees.montant)}</strong>
        </span>
      </p>

      <section aria-label="Commandes par statut" className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Commandes par statut</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {STATUTS.map((st) => (
            <li key={st.id}>
              <Link href={`/admin/commandes?f=${st.id}`} className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${statutClasse(st.id)}`}>
                {st.label} <strong>{s.parStatut[st.id] ?? 0}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Ventes par jour" className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Ventes par jour</h2>
        <div
          role="img"
          aria-label={`Chiffre d'affaires par jour du ${jourFr(periode.debut)} au ${jourFr(periode.fin)}, maximum ${formatPrice(maxJour)}`}
          className="mt-4 flex h-40 items-end gap-[2px] border-b border-[#ede8e0]"
        >
          {s.parJour.map((j) => (
            <div key={j.jour} title={`${jourFr(j.jour)} : ${formatPrice(j.ca)} · ${j.n} commande${j.n > 1 ? "s" : ""}`} className="flex h-full min-w-[3px] flex-1 items-end">
              <div className="w-full rounded-t-sm bg-[#173c32]" style={{ height: j.ca > 0 ? `${Math.max(3, (j.ca / maxJour) * 100)}%` : "0" }} />
            </div>
          ))}
        </div>
        <p className="mt-2 flex justify-between text-xs text-[#5b564e]">
          <span>{jourFr(periode.debut)}</span>
          <span>max {formatPrice(maxJour)}</span>
          <span>{jourFr(periode.fin)}</span>
        </p>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section aria-label="Produits les plus vendus" className={carte}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Produits les plus vendus</h2>
          {s.top.length === 0 ? (
            <p className="mt-3 text-sm text-[#5b564e]">Aucune vente sur la période.</p>
          ) : (
            <ol className="mt-2 divide-y divide-[#f1ede6]">
              {s.top.map((t, i) => (
                <li key={t.nom + i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                  <span>
                    <span className="text-[#5b564e]">{i + 1}.</span> {t.nom}
                  </span>
                  <span className="shrink-0 text-right">
                    <strong>{t.quantite}</strong> · {formatPrice(t.montant)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-label="Produits jamais vendus sur la période" className={carte}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Jamais vendus sur la période</h2>
          {s.jamais.length === 0 ? (
            <p className="mt-3 text-sm text-[#5b564e]">Tous les produits en vente ont été commandés.</p>
          ) : (
            <>
              <ul className="mt-2 divide-y divide-[#f1ede6]">
                {s.jamais.slice(0, 10).map((x) => (
                  <li key={x.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                    <Link href={`/admin/produits/${x.id}`} className="underline-offset-4 hover:underline">
                      {x.name}
                    </Link>
                    <span className="shrink-0">{formatPrice(x.price_xof ?? 0)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-[#5b564e]">
                10 sur {s.jamais.length}, du plus cher au moins cher : idées de promotions.
              </p>
            </>
          )}
        </section>
      </div>

      <section aria-label="Exports" className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#5b564e]">Exports Excel (CSV)</h2>
        <p className="mt-1 text-xs text-[#5b564e]">Commandes et lignes : période affichée ({periode.libelle}), hors annulées, remboursées et échouées. Clients et produits : tout.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <a href={`/admin/export/commandes?${exportPeriode}`} download className={lienExport}>
            Commandes
          </a>
          <a href={`/admin/export/lignes?${exportPeriode}`} download className={lienExport}>
            Lignes de commande
          </a>
          <a href="/admin/export/clients" download className={lienExport}>
            Clients
          </a>
          <a href="/admin/export/produits" download className={lienExport}>
            Produits
          </a>
        </div>
        <p className="mt-3 text-xs text-[#5b564e]">
          Besoin de tout voir ?{" "}
          <a href={`/admin/export/commandes?${exportPeriode}&inclure=tout`} download className="underline underline-offset-4">
            Commandes avec annulées, remboursées et échouées
          </a>
        </p>
      </section>
    </>
  );
}
