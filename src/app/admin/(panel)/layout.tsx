import Link from "next/link";
import { logout } from "@/app/admin/actions";
import AdminNav from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin/auth";

/** Cadre de l'admin connecté. La session est vérifiée côté serveur ici ET dans chaque page / action. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireAdmin();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new");
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 md:px-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <Link href="/admin" className="font-display text-xl">
          Administration
        </Link>
        <form action={logout}>
          <button type="submit" className="min-h-11 rounded-full border border-[#173c32] px-5 text-sm font-semibold text-[#173c32]">
            Se déconnecter
          </button>
        </form>
      </header>
      <AdminNav nouvelles={count ?? 0} />
      {children}
    </div>
  );
}
