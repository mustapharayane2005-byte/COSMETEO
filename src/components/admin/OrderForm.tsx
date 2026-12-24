"use client";

import { useActionState } from "react";
import { updateOrder, type ActionState } from "@/app/admin/actions";
import { MODES_PAIEMENT, PAIEMENTS, STATUTS } from "@/lib/admin/orders";

const champ = "mt-1 block min-h-12 w-full rounded-xl border border-[#d8d2c8] bg-white px-4 text-base";
const label = "text-sm font-medium";

type Props = { id: string; status: string; paymentStatus: string; paymentMethod: string };

export default function OrderForm({ id, status, paymentStatus, paymentMethod }: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateOrder, {});
  const modeConnu = MODES_PAIEMENT.some((m) => m.id === paymentMethod);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm">
      <input type="hidden" name="id" value={id} />
      <label className={label}>
        Statut
        <select name="status" defaultValue={status} className={champ}>
          {STATUTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Paiement
        <select name="payment_status" defaultValue={paymentStatus} className={champ}>
          {PAIEMENTS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Mode de paiement
        <select name="payment_method" defaultValue={paymentMethod} className={champ}>
          {!modeConnu && <option value={paymentMethod}>{paymentMethod}</option>}
          {MODES_PAIEMENT.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="rounded-xl bg-[#fde8e6] p-3 text-sm font-medium text-[#b3261e]">
            {state.error}
          </p>
        )}
        {state.ok && <p className="rounded-xl bg-[#e3f1e8] p-3 text-sm font-medium text-[#1d5a37]">{state.ok}</p>}
      </div>
      <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[#173c32] px-6 text-base font-semibold text-white disabled:opacity-60">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
