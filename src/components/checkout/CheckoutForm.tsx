"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { passerCommande, type CommandeState } from "@/app/commande/actions";
import { useCart } from "@/components/cart/CartContext";
import Turnstile, { TURNSTILE_ACTIF } from "@/components/checkout/Turnstile";
import { COMMANDE_INDISPONIBLE } from "@/lib/checkout";
import { formatPrice } from "@/lib/format";

const champ = "mt-1 block min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-white px-4 text-base";
const label = "text-sm font-medium";

type Props = { disponible: boolean; uuidParSlug: Record<string, string> };

/** Formulaire de commande. Le navigateur n'envoie que des identifiants produit et des quantités : jamais de prix. */
export default function CheckoutForm({ disponible, uuidParSlug }: Props) {
  const { lines, subtotal, count } = useCart();
  const [state, action, pending] = useActionState<CommandeState, FormData>(passerCommande, {});
  const [jeton, setJeton] = useState<string | null>(null);

  if (!disponible) {
    return (
      <p role="alert" className="panel p-8 text-center">
        {COMMANDE_INDISPONIBLE}.{" "}
        <Link href="/contact" className="underline underline-offset-4">
          Nous contacter
        </Link>
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="panel grid place-items-center gap-5 px-6 py-20 text-center">
        <p className="h2">Votre panier est vide</p>
        <Link href="/boutique" className="inline-flex min-h-12 items-center rounded-full border border-green px-7 font-semibold uppercase text-green">
          Explorer la boutique
        </Link>
      </div>
    );
  }

  // Lignes sans identifiant (panier ancien) : retrouvé par le slug via le catalogue.
  const items = lines.map((l) => ({ product_id: l.productId ?? uuidParSlug[l.slug] ?? "", quantity: l.qty }));
  const incomplet = items.some((i) => !i.product_id);

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      {/* Champ piège : invisible pour une personne, rempli par les robots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Ne pas remplir
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid content-start gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Prénom
            <input name="prenom" required minLength={2} maxLength={80} autoComplete="given-name" className={champ} />
          </label>
          <label className={label}>
            Nom
            <input name="nom" required minLength={2} maxLength={80} autoComplete="family-name" className={champ} />
          </label>
        </div>
        <label className={label}>
          Téléphone
          <input name="phone" type="tel" required inputMode="tel" autoComplete="tel" minLength={8} maxLength={25} pattern="[0-9+ .()\-]{8,25}" placeholder="ex. 01 90 00 00 00" className={champ} />
        </label>
        <label className={label}>
          Adresse de livraison
          <textarea name="address" required minLength={8} maxLength={300} rows={3} autoComplete="street-address" placeholder="Ville, quartier, repère" className={`${champ} py-3`} />
        </label>
        <label className={label}>
          Note (facultatif)
          <textarea name="notes" maxLength={500} rows={2} placeholder="Précision pour la livraison…" className={`${champ} py-3`} />
        </label>
      </div>

      <aside className="panel h-fit p-6 md:p-8 lg:sticky lg:top-32">
        <h2 className="text-[1.125rem] font-semibold uppercase tracking-[0.02em]">Récapitulatif</h2>
        <ul className="mt-4 divide-y divide-[var(--line)] text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-3">
              <span>
                {l.qty} × {l.name}
              </span>
              <span className="shrink-0">{formatPrice(l.qty * l.price)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-baseline justify-between border-t border-[var(--line)] pt-4">
          <span className="font-semibold uppercase">Total ({count})</span>
          <span className="text-xl">{formatPrice(subtotal)}</span>
        </p>
        <p className="mt-2 text-xs text-[var(--muted)]">Le total définitif est calculé par la boutique à la validation. Pas de paiement en ligne : la pharmacie vous contactera.</p>

        <label className="mt-5 flex items-start gap-3 text-sm leading-snug">
          <input type="checkbox" name="accepte" required className="mt-0.5 size-5 shrink-0 accent-[#173C32]" />
          <span>
            J&apos;ai lu et j&apos;accepte les{" "}
            <Link href="/livraison" className="underline underline-offset-4">
              conditions de livraison et de retour
            </Link>
          </span>
        </label>

        <Turnstile essai={state} onJeton={setJeton} />

        <div aria-live="polite">
          {(state.error || incomplet) && (
            <p role="alert" className="mt-4 rounded-xl bg-[#fde8e6] p-3 text-sm font-medium text-[#b3261e]">
              {incomplet ? "Un produit de votre panier n'est plus valide. Retirez-le depuis le panier." : state.error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending || incomplet || (TURNSTILE_ACTIF && !jeton)}
          className="mt-6 min-h-12 w-full rounded-full bg-[#173C32] text-[1.125rem] font-semibold uppercase tracking-[0.02em] text-white disabled:opacity-60"
        >
          {pending ? "Envoi…" : "Valider la commande"}
        </button>
      </aside>
    </form>
  );
}
