import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

/** Client Supabase côté serveur lié à la session de l'utilisateur (cookies). Pages et Server Actions de l'admin. */
export async function createSessionClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Variables Supabase manquantes");
  const store = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* appelé depuis un composant serveur (cookies en lecture seule) : le proxy rafraîchit la session */
        }
      },
    },
  });
}
