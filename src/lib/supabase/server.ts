import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Durée de validité (secondes) des lectures du catalogue : le site se met à jour au plus tard 60 s après une modification. */
export const REVALIDATE_SECONDS = 60;

/**
 * Client Supabase côté serveur, lecture publique (clé publishable, RLS) : catégories et produits actifs.
 * Renvoie null si les variables d'environnement manquent : l'appelant utilise alors le repli (products.json).
 * Aucune clé secrète ici : uniquement NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 */
export function createCatalogueClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Lecture mise en cache par Next et renouvelée toutes les 60 s (pages statiques régénérées).
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: REVALIDATE_SECONDS, tags: ["catalogue"] } }) },
  });
}
