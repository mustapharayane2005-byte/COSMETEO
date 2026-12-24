/** Variables publiques Supabase (clé publishable / anon uniquement : jamais de clé secrète dans ce projet). */
export function getSupabaseEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export const PRODUCT_IMAGES_BUCKET = "product-images";
