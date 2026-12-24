import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/session";
import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Vérifie la session CÔTÉ SERVEUR avec auth.getUser() (qui interroge Supabase : getSession se contenterait du cookie).
 * Sans session valide : redirection vers /admin/login. À appeler dans chaque page ET chaque Server Action de l'admin.
 */
export async function requireAdmin() {
  if (!getSupabaseEnv()) redirect("/admin/login");
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/admin/login");
  return { supabase, user: data.user };
}
