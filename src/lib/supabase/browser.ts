import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

/** Client Supabase navigateur (session par cookies) : sert uniquement à envoyer les photos produit. */
export function createBrowserSupabase() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Variables Supabase manquantes");
  return createBrowserClient(env.url, env.key);
}
