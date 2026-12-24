import HeaderClient from "@/components/HeaderClient";
import { buildNav } from "@/data/nav";
import { noelLien } from "@/data/noel";

/** En-tête : calcule la navigation côté serveur (marques par catégorie, badges) puis la passe au composant client. */
export default async function Header() {
  return <HeaderClient nav={await buildNav()} noelLien={await noelLien()} />;
}
