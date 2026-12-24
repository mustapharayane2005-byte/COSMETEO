"use client";

import { useActionState } from "react";
import { login, type ActionState } from "@/app/admin/actions";

const champ = "mt-1 block min-h-12 w-full rounded-xl border border-[#d8d2c8] bg-white px-4 text-base";

export default function LoginForm({ erreurInitiale }: { erreurInitiale?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(login, { error: erreurInitiale });
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-white p-6 shadow-sm">
      <label className="text-sm font-medium">
        E-mail
        <input name="email" type="email" required autoComplete="email" inputMode="email" className={champ} />
      </label>
      <label className="text-sm font-medium">
        Mot de passe
        <input name="password" type="password" required autoComplete="current-password" className={champ} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm font-medium text-[#b3261e]">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[#173c32] px-6 text-base font-semibold text-white disabled:opacity-60">
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
