import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Administration" },
  robots: { index: false, follow: false, nocache: true },
};

/** Espace admin : aucun en-tête, pied de page, panier ni pop-up du site public. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#F7F5F1] text-[#1A1A1A]">{children}</div>;
}
