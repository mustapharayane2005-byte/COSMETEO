export const STATUTS = [
  { id: "new", label: "Nouvelle", classe: "bg-[#fff1d6] text-[#8a5a00]" },
  { id: "confirmed", label: "Confirmée", classe: "bg-[#e6eef9] text-[#244a85]" },
  { id: "preparing", label: "En préparation", classe: "bg-[#efe6f7] text-[#5b2a86]" },
  { id: "shipped", label: "Expédiée", classe: "bg-[#e0f2f1] text-[#0b5f58]" },
  { id: "delivered", label: "Livrée", classe: "bg-[#e3f1e8] text-[#1d5a37]" },
  { id: "cancelled", label: "Annulée", classe: "bg-[#eee] text-[#555]" },
] as const;
export type StatutId = (typeof STATUTS)[number]["id"];

export const PAIEMENTS = [
  { id: "unpaid", label: "Non payé" },
  { id: "paid", label: "Payé" },
  { id: "refunded", label: "Remboursé" },
  { id: "failed", label: "Échoué" },
] as const;
export type PaiementId = (typeof PAIEMENTS)[number]["id"];

/** Modes de paiement proposés (a_confirmer = valeur par défaut des nouvelles commandes). */
export const MODES_PAIEMENT = [
  { id: "a_confirmer", label: "À confirmer" },
  { id: "especes", label: "Espèces à la livraison" },
  { id: "mobile_money", label: "Mobile Money" },
  { id: "carte", label: "Carte bancaire" },
  { id: "virement", label: "Virement" },
] as const;

export const statutLabel = (id: string) => STATUTS.find((s) => s.id === id)?.label ?? id;
export const statutClasse = (id: string) => STATUTS.find((s) => s.id === id)?.classe ?? "bg-[#eee] text-[#555]";
export const paiementLabel = (id: string) => PAIEMENTS.find((p) => p.id === id)?.label ?? id;
export const modeLabel = (id: string | null) => MODES_PAIEMENT.find((m) => m.id === id)?.label ?? id ?? "—";

export type OrderRow = {
  id: string;
  order_number: string | number;
  customer_name: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  status: string;
  payment_method: string | null;
  payment_status: string;
  total_xof: number;
  created_at: string;
};

/** Numéro au format international sans « + » (Bénin : indicatif 229). Sert de clé de regroupement des clients, à tel: et à wa.me. */
export function numeroInternational(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("229") && d.length >= 11) return d;
  if (d.length === 8 || d.length === 10) return `229${d}`;
  return d;
}

/** Une commande compte dans le chiffre d'affaires, le panier moyen, les classements et le total dépensé : ni annulée, ni remboursée, ni au paiement échoué. */
export const compteDansCA = (o: { status: string; payment_status: string }) => o.status !== "cancelled" && o.payment_status !== "refunded" && o.payment_status !== "failed";

export const dateCommande = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Colonnes lues pour les listes (l'adresse et la note ne servent qu'au détail). */
export const COLONNES_LISTE = "id, order_number, customer_name, phone, status, payment_method, payment_status, total_xof, created_at";

/** Recherche par nom (tous les mots) ou par numéro de téléphone (au moins 3 chiffres, quel que soit le format saisi). */
export function correspond(nom: string, phone: string, q: string): boolean {
  const mots = norm(q).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return true;
  const chiffres = q.replace(/\D/g, "");
  if (chiffres.length >= 3 && numeroInternational(phone).includes(chiffres)) return true;
  return mots.every((m) => norm(nom).includes(m));
}
