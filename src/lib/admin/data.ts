/**
 * Lit toutes les lignes d'une requête Supabase par pages de 1 000 (limite par défaut de l'API : un simple .limit(5000) serait coupé à 1 000).
 * `page(from, to)` doit renvoyer la requête avec un tri stable et .range(from, to).
 */
export async function lirePages<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>, max = 50_000): Promise<T[]> {
  const taille = 1000;
  const out: T[] = [];
  for (let from = 0; from < max; from += taille) {
    const { data, error } = await page(from, from + taille - 1);
    if (error) throw new Error("lecture impossible");
    const lot = (data ?? []) as T[];
    out.push(...lot);
    if (lot.length < taille) break;
  }
  return out;
}
