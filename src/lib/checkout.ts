/**
 * Interrupteur de la commande en ligne. Mettre à true une fois la validation faite.
 * À false : le panier affiche « Commander — Bientôt disponible » (bouton inactif), /commande renvoie vers le panier
 * et la Server Action de commande refuse toute demande.
 */
export const CHECKOUT_PRET = false;

/** Message affiché quand la commande est activée mais que le catalogue vient du repli (products.json : pas d'identifiants produit). */
export const COMMANDE_INDISPONIBLE = "Commande momentanément indisponible, contactez-nous";

/** Cookie court (1 h) qui transmet le numéro et le total de la commande à /commande/merci. */
export const COOKIE_COMMANDE = "cosmeteo-commande";
