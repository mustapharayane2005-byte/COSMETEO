import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import PageShell from "@/components/PageShell";
import { getCatalogue } from "@/data/products";
import { CHECKOUT_PRET } from "@/lib/checkout";

export const metadata: Metadata = { title: "Commande", robots: { index: false, follow: false } };

export default async function CommandePage() {
  // Commande désactivée : on renvoie vers le panier (bouton « Bientôt disponible »).
  if (!CHECKOUT_PRET) redirect("/panier");
  const { allProducts, fromDatabase } = await getCatalogue();
  // Identifiant (uuid) par produit : sert aux paniers enregistrés avant l'ajout de l'identifiant. Aucun prix ici.
  const uuidParSlug = Object.fromEntries(allProducts.filter((p) => p.uuid).map((p) => [p.slug, p.uuid!]));
  return (
    <PageShell>
      <section className="container pb-[clamp(56px,8vw,112px)]">
        <h1 className="h2 py-8 !text-[clamp(2.25rem,1.2rem+3.4vw,4rem)] md:py-14">Commande</h1>
        <CheckoutForm disponible={fromDatabase} uuidParSlug={uuidParSlug} />
      </section>
    </PageShell>
  );
}
