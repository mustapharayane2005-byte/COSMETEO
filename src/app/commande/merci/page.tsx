import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ClearCart from "@/components/checkout/ClearCart";
import PageShell from "@/components/PageShell";
import { COOKIE_COMMANDE } from "@/lib/checkout";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Commande enregistrée", robots: { index: false, follow: false } };

export default async function MerciPage() {
  const brut = (await cookies()).get(COOKIE_COMMANDE)?.value;
  let commande: { n: string | number; t: number | null } | null = null;
  try {
    const v = brut ? JSON.parse(brut) : null;
    if (v && (typeof v.n === "string" || typeof v.n === "number")) commande = { n: v.n, t: typeof v.t === "number" ? v.t : null };
  } catch {
    /* cookie illisible : on traite comme absent */
  }
  // Pas de commande récente (page rouverte plus tard, robot) : retour à l'accueil.
  if (!commande) redirect("/");

  return (
    <PageShell>
      <ClearCart />
      <section className="container pb-[clamp(56px,8vw,112px)]">
        <div className="panel mx-auto mt-8 grid max-w-xl gap-4 p-8 text-center md:mt-14 md:p-12">
          <h1 className="h2">Merci pour votre commande</h1>
          <p className="text-lg">
            Numéro de commande : <strong>{commande.n}</strong>
          </p>
          {commande.t != null && (
            <p className="text-lg">
              Total : <strong>{formatPrice(commande.t)}</strong>
            </p>
          )}
          <p className="text-[var(--muted)]">La pharmacie vous contactera pour confirmer le paiement et la livraison.</p>
          <Link href="/boutique" className="mx-auto mt-2 inline-flex min-h-12 items-center rounded-full border border-green px-7 font-semibold uppercase text-green">
            Continuer mes achats
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
