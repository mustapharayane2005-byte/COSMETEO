import { compteDansCA, numeroInternational, type OrderRow } from "@/lib/admin/orders";

export type Client = { cle: string; nom: string; phone: string; commandes: number; depense: number; derniere: string };

/**
 * Regroupe les commandes par numéro de téléphone (format international).
 * `commandes` doit être triée de la plus récente à la plus ancienne : la première rencontrée donne le nom et la dernière commande.
 * Les commandes annulées, remboursées ou au paiement échoué comptent dans le nombre de commandes mais pas dans le total dépensé.
 */
export function regrouperClients(commandes: Pick<OrderRow, "customer_name" | "phone" | "status" | "payment_status" | "total_xof" | "created_at">[]): Client[] {
  const parCle = new Map<string, Client>();
  for (const o of commandes) {
    const cle = numeroInternational(o.phone);
    const c = parCle.get(cle) ?? { cle, nom: o.customer_name, phone: o.phone, commandes: 0, depense: 0, derniere: o.created_at };
    c.commandes += 1;
    if (compteDansCA(o)) c.depense += o.total_xof;
    parCle.set(cle, c);
  }
  return [...parCle.values()];
}
