import Link from "next/link";
import { logout } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";

/** Cadre de l'admin connecté. La session est vérifiée côté serveur ici ET dans chaque page / action. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 md:px-6">
      <header className="mb-6 flex items-center justify-between gap-3">
        <Link href="/admin" className="font-display text-xl">
          Administration · Produits
        </Link>
        <form action={logout}>
          <button type="submit" className="min-h-11 rounded-full border border-[#173c32] px-5 text-sm font-semibold text-[#173c32]">
            Se déconnecter
          </button>
        </form>
      </header>
      {children}
    </div>
  );
}
