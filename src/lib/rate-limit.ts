/**
 * Limite de commandes par numéro de téléphone, tenue en mémoire du serveur.
 * La table des commandes n'est pas lisible avec la clé publishable (RLS : admin et équipe seulement), donc on ne peut
 * pas compter les commandes en base d'ici. Cette limite est « au mieux » : elle repart de zéro au redémarrage et n'est
 * pas partagée entre instances serverless. Une limite stricte demande un contrôle dans create_order (voir CLAUDE.md).
 */
export const MAX_COMMANDES_PAR_HEURE = 5;
const FENETRE_MS = 60 * 60 * 1000;
const MAX_CLES = 5000;

const commandes = new Map<string, number[]>();

function recentes(cle: string, maintenant: number): number[] {
  const liste = (commandes.get(cle) ?? []).filter((t) => maintenant - t < FENETRE_MS);
  if (liste.length) commandes.set(cle, liste);
  else commandes.delete(cle);
  return liste;
}

export function limiteAtteinte(cle: string): boolean {
  return recentes(cle, Date.now()).length >= MAX_COMMANDES_PAR_HEURE;
}

export function enregistrerCommande(cle: string): void {
  const maintenant = Date.now();
  if (commandes.size >= MAX_CLES) for (const k of commandes.keys()) recentes(k, maintenant);
  if (commandes.size >= MAX_CLES) commandes.clear();
  commandes.set(cle, [...recentes(cle, maintenant), maintenant]);
}
