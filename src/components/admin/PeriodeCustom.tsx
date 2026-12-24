"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Période personnalisée : deux dates, bouton avec état d'attente pendant le chargement. */
export default function PeriodeCustom({ debut, fin, actif }: { debut: string; fin: string; actif: boolean }) {
  const router = useRouter();
  const [d, setD] = useState(debut);
  const [f, setF] = useState(fin);
  const [pending, start] = useTransition();
  const champ = "mt-1 block min-h-12 w-full rounded-xl border border-[#d8d2c8] bg-white px-3 text-base";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!d || !f) return;
        start(() => router.push(`/admin/tableau-de-bord?${new URLSearchParams({ p: "perso", debut: d, fin: f }).toString()}`));
      }}
      className={`mt-3 grid grid-cols-2 items-end gap-3 sm:max-w-xl sm:grid-cols-[1fr_1fr_auto] ${actif ? "" : "opacity-90"}`}
    >
      <label className="text-sm font-medium">
        Du
        <input type="date" required value={d} max={f || undefined} onChange={(e) => setD(e.target.value)} className={champ} />
      </label>
      <label className="text-sm font-medium">
        Au
        <input type="date" required value={f} min={d || undefined} onChange={(e) => setF(e.target.value)} className={champ} />
      </label>
      <button type="submit" disabled={pending} className="col-span-2 min-h-12 rounded-full bg-[#173c32] px-6 text-base font-semibold text-white disabled:opacity-60 sm:col-span-1">
        {pending ? "Chargement…" : "Afficher"}
      </button>
    </form>
  );
}
