import { brands } from "@/data/brands";
import { slugify } from "@/lib/slug";
import type { createSessionClient } from "@/lib/supabase/session";

/** Marques à proposer dans le formulaire : liste du site + marques déjà saisies en base (sans doublon de casse ou de ponctuation). */
export async function listeMarques(supabase: Awaited<ReturnType<typeof createSessionClient>>): Promise<string[]> {
  const { data } = await supabase.from("products").select("brand").not("brand", "is", null).limit(5000);
  const parSlug = new Map<string, string>(brands.map((b) => [b.slug, b.name]));
  for (const r of data ?? []) {
    const nom = (r.brand as string | null)?.trim();
    if (nom && !parSlug.has(slugify(nom))) parSlug.set(slugify(nom), nom);
  }
  return [...parSlug.values()].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
}
