"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LIENS = [
  { href: "/admin/tableau-de-bord", label: "Tableau de bord", exact: false, staff: false },
  { href: "/admin", label: "Produits", exact: true, staff: false },
  { href: "/admin/commandes", label: "Commandes", exact: false, staff: true },
  { href: "/admin/clients", label: "Clients", exact: false, staff: true },
];

/** Menu de l'admin ; la pastille indique le nombre de commandes « Nouvelle ». */
export default function AdminNav({ nouvelles, role }: { nouvelles: number; role: "admin" | "staff" }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="mb-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {LIENS.filter((l) => role === "admin" || l.staff).map((l) => {
        const actif = l.exact ? pathname === l.href || pathname.startsWith("/admin/produits") : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={actif ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold ${actif ? "border-[#173c32] bg-[#173c32] text-white" : "border-[#d8d2c8] bg-white"}`}
          >
            {l.label}
            {l.href === "/admin/commandes" && nouvelles > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-[#b3261e] px-1.5 text-xs font-bold leading-5 text-white" aria-label={`${nouvelles} nouvelle${nouvelles > 1 ? "s" : ""}`}>
                {nouvelles}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
