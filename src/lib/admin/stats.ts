import { compteDansCA, numeroInternational } from "@/lib/admin/orders";
import { jourLocal, jours, type Periode } from "@/lib/admin/periode";

export type CommandeStat = {
  phone: string;
  status: string;
  payment_status: string;
  total_xof: number;
  created_at: string;
  order_items: { product_id: string | null; product_name: string; quantity: number; unit_price_xof: number }[];
};
export type ProduitStat = { id: string; name: string; brand: string | null; price_xof: number | null; stock: number | null; is_active: boolean };

export type Stats = {
  nbCommandes: number;
  nbAnnulees: number;
  /** Chiffre d'affaires : commandes non annulées dont le paiement n'est ni remboursé ni échoué. */
  ca: number;
  paye: number;
  aEncaisser: number;
  /** Commandes non annulées remboursées ou au paiement échoué : hors chiffre d'affaires, affichées à part. */
  remboursees: { n: number; montant: number };
  panierMoyen: number | null;
  parStatut: Record<string, number>;
  nouveaux: number;
  recurrents: number;
  top: { nom: string; quantite: number; montant: number }[];
  jamais: ProduitStat[];
  parJour: { jour: string; ca: number; n: number }[];
};

/**
 * Chiffres de la période. Le chiffre d'affaires, le panier moyen, les classements et les clients excluent les commandes annulées
 * (status cancelled) et celles remboursées ou échouées (payment_status refunded / failed) ; ces dernières sont comptées à part.
 * « payé » = payment_status paid, « à encaisser » = unpaid. `acheteursAvant` : numéros (format international) ayant déjà acheté avant la période.
 */
export function calculerStats(commandes: CommandeStat[], acheteursAvant: Set<string>, produits: ProduitStat[], p: Periode): Stats {
  const valides = commandes.filter(compteDansCA);
  const remboursees = commandes.filter((c) => c.status !== "cancelled" && !compteDansCA(c));
  const somme = (l: CommandeStat[]) => l.reduce((n, c) => n + c.total_xof, 0);
  const ca = somme(valides);
  const paye = somme(valides.filter((c) => c.payment_status === "paid"));
  const aEncaisser = somme(valides.filter((c) => c.payment_status === "unpaid"));

  const parStatut: Record<string, number> = {};
  for (const c of commandes) parStatut[c.status] = (parStatut[c.status] ?? 0) + 1;

  // Clients de la période (commandes non annulées) : nouveau = n'avait jamais acheté avant, récurrent = avait déjà acheté.
  const acheteurs = new Set(valides.map((c) => numeroInternational(c.phone)));
  let nouveaux = 0;
  for (const n of acheteurs) if (!acheteursAvant.has(n)) nouveaux++;

  const ventes = new Map<string, { nom: string; quantite: number; montant: number }>();
  for (const c of valides)
    for (const i of c.order_items) {
      const cle = i.product_id ?? i.product_name;
      const v = ventes.get(cle) ?? { nom: i.product_name, quantite: 0, montant: 0 };
      v.quantite += i.quantity;
      v.montant += i.quantity * i.unit_price_xof;
      ventes.set(cle, v);
    }
  const top = [...ventes.values()].sort((a, b) => b.quantite - a.quantite || b.montant - a.montant).slice(0, 10);

  // Produits visibles, avec prix (donc achetables), sans aucune vente sur la période : les plus chers d'abord.
  const vendus = new Set(valides.flatMap((c) => c.order_items.map((i) => i.product_id).filter(Boolean)));
  const jamais = produits.filter((x) => x.is_active && x.price_xof != null && !vendus.has(x.id)).sort((a, b) => (b.price_xof ?? 0) - (a.price_xof ?? 0));

  const parJourMap = new Map(jours(p).map((j) => [j, { jour: j, ca: 0, n: 0 }]));
  for (const c of valides) {
    const j = parJourMap.get(jourLocal(c.created_at));
    if (j) {
      j.ca += c.total_xof;
      j.n += 1;
    }
  }

  return {
    nbCommandes: commandes.length,
    nbAnnulees: commandes.filter((c) => c.status === "cancelled").length,
    ca,
    paye,
    aEncaisser,
    remboursees: { n: remboursees.length, montant: somme(remboursees) },
    panierMoyen: valides.length > 0 ? Math.round(ca / valides.length) : null,
    parStatut,
    nouveaux,
    recurrents: acheteurs.size - nouveaux,
    top,
    jamais,
    parJour: [...parJourMap.values()],
  };
}
