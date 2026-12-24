import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/session";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** Utilisateur connecté mais sans rôle : on efface sa session puis retour à la connexion (message générique). */
export async function GET() {
  if (getSupabaseEnv()) {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login?e=1");
}
