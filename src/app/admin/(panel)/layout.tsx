import Link from "next/link";
import { logout } from "@/app/admin/actions";
import AdminNav from "@/components/admin/AdminNav";
import { requireRole, ROLE_LABEL } from "@/lib/admin/auth";

/** Cadre de l'admin connecté. La session est vérifiée côté serveur ici ET dans chaque page / action. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, role } = await requireRole("admin", "staff");
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new");
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 md:px-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <Link href="/admin" className="font-display text-xl">
          Administration
        </Link>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[#e8e3da] px-3 py-1 text-xs font-semibold text-[#5b564e]">{ROLE_LABEL[role]}</span>
        <form action={logout}>
          <button type="submit" className="min-h-11 rounded-full border border-[#173c32] px-5 text-sm font-semibold text-[#173c32]">
            Se déconnecter
          </button>
        </form>
        </div>
      </header>
      <AdminNav nouvelles={count ?? 0} role={role} />
      {children}
    </div>
  );
}
