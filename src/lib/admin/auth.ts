import { cache } from "react";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/session";
import { getSupabaseEnv } from "@/lib/supabase/env";

export type Role = "admin" | "staff";
export const ROLE_LABEL: Record<Role, string> = { admin: "Administrateur", staff: "Équipe" };

/** Page d'arrivée de l'équipe (staff) : seule zone qui lui est ouverte avec Clients. */
export const ACCUEIL_STAFF = "/admin/commandes";

/**
 * Utilisateur et rôle, lus UNE SEULE FOIS par requête (cache React) : auth.getUser() interroge Supabase
 * (getSession se contenterait du cookie), puis la ligne de l'utilisateur dans user_roles (lisible par lui-même, RLS).
 */
const lireSession = cache(async () => {
  if (!getSupabaseEnv()) return null;
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { supabase, user: null, role: null };
  const { data: ligne, error: erreurRole } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
  // Erreur de lecture (réseau…) : on n'invente pas « sans rôle », on laisse la page d'erreur de Next s'afficher.
  if (erreurRole) throw new Error("Rôle illisible");
  const role = ligne?.role === "admin" || ligne?.role === "staff" ? (ligne.role as Role) : null;
  return { supabase, user: data.user, role };
});

/**
 * Contrôle d'accès côté serveur : à appeler dans chaque page, Server Action et route d'export de l'admin.
 * - sans session : /admin/login ;
 * - connecté sans rôle : déconnexion puis /admin/login avec le message générique « Identifiants incorrects » ;
 * - rôle non autorisé ici (équipe sur une page réservée à l'admin) : /admin/commandes.
 */
export async function requireRole(...autorises: Role[]) {
  const s = await lireSession();
  if (!s || !s.user) redirect("/admin/login");
  if (!s.role) redirect("/admin/sans-acces"); // route qui efface les cookies de session (impossible depuis un rendu)
  if (!autorises.includes(s.role)) redirect(ACCUEIL_STAFF);
  return { supabase: s.supabase, user: s.user, role: s.role };
}
