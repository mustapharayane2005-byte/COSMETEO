import Link from "next/link";
import { requireRole } from "@/lib/admin/auth";
import { formatPrice } from "@/lib/format";

type Props = { searchParams: Promise<{ q?: string | string[]; f?: string | string[] }> };

type Row = {
  id: string;
  name: string;
  brand: string | null;
  price_xof: number | null;
  stock: number | null;
  is_active: boolean;
  image_url: string | null;
  image_provisional: boolean | null;
  category_id: string | null;
};

const FILTRES = [
  { id: "tous", label: "Tous" },
  { id: "sans-prix", label: "Sans prix" },
  { id: "sans-photo", label: "Sans photo définitive" },
  { id: "masques", label: "Masqués" },
  { id: "rupture", label: "Rupture" },
] as const;
type FiltreId = (typeof FILTRES)[number]["id"];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const sansPhotoDefinitive = (p: Row) => !p.image_url || p.image_provisional === true;

const FILTRER: Record<FiltreId, (p: Row) => boolean> = {
  tous: () => true,
  "sans-prix": (p) => p.price_xof == null,
  "sans-photo": sansPhotoDefinitive,
  masques: (p) => !p.is_active,
  rupture: (p) => p.stock === 0,
};

function Etat({ p }: { p: Row }) {
  const pastilles = [
    !p.is_active && { t: "Masqué", c: "bg-[#eee] text-[#555]" },
    p.stock === 0 && { t: "Rupture", c: "bg-[#fde8e6] text-[#b3261e]" },
    p.price_xof == null && { t: "Sans prix", c: "bg-[#fff1d6] text-[#8a5a00]" },
    sansPhotoDefinitive(p) && { t: "Photo à faire", c: "bg-[#e6eef9] text-[#244a85]" },
  ].filter(Boolean) as { t: string; c: string }[];
  return (
    <span className="flex flex-wrap gap-1.5">
      {pastilles.map((x) => (
        <span key={x.t} className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${x.c}`}>
          {x.t}
        </span>
      ))}
    </span>
  );
}

export default async function AdminProduitsPage({ searchParams }: Props) {
  const { supabase } = await requireRole("admin");
  const { count: nouvelles } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new");
  const sp = await searchParams;
  const q = un(sp.q).trim().slice(0, 80);
  const f: FiltreId = FILTRES.some((x) => x.id === un(sp.f)) ? (un(sp.f) as FiltreId) : "tous";

  const [prods, cats] = await Promise.all([
    supabase.from("products").select("id, name, brand, price_xof, stock, is_active, image_url, image_provisional, category_id").order("name").limit(5000),
    supabase.from("categories").select("id, name"),
  ]);
  if (prods.error) {
    return <p role="alert" className="rounded-2xl bg-white p-6 text-[#b3261e]">Lecture des produits impossible. Reconnectez-vous puis réessayez.</p>;
  }
  const all = (prods.data ?? []) as Row[];
  const categorie = new Map((cats.data ?? []).map((c) => [c.id as string, c.name as string]));

  const compteurs = [
    { label: "Total", n: all.length },
    { label: "Avec prix", n: all.filter((p) => p.price_xof != null).length },
    { label: "Sans prix", n: all.filter((p) => p.price_xof == null).length },
    { label: "Masqués", n: all.filter((p) => !p.is_active).length },
  ];

  const mots = norm(q).split(/\s+/).filter(Boolean);
  const liste = all.filter((p) => FILTRER[f](p) && mots.every((m) => norm(`${p.name} ${p.brand ?? ""}`).includes(m)));
  const lien = (filtre: FiltreId) => `/admin?${new URLSearchParams({ ...(q && { q }), ...(filtre !== "tous" && { f: filtre }) }).toString()}`;

  return (
    <>
      {(nouvelles ?? 0) > 0 && (
        <Link href="/admin/commandes?f=new" className="mb-4 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-[#fff1d6] px-4 py-3 font-semibold text-[#8a5a00]">
          <span>
            {nouvelles} nouvelle{(nouvelles ?? 0) > 1 ? "s" : ""} commande{(nouvelles ?? 0) > 1 ? "s" : ""} à traiter
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}
      <Link href="/admin/produits/nouveau" className="mb-4 flex min-h-12 items-center justify-center rounded-full bg-[#173c32] px-6 text-base font-semibold text-white md:inline-flex">
        + Ajouter un produit
      </Link>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {compteurs.map((c) => (
          <li key={c.label} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-2xl font-semibold">{c.n}</p>
            <p className="text-sm text-[#5b564e]">{c.label}</p>
          </li>
        ))}
      </ul>

      <form action="/admin" className="mt-6 flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          type="search"
          placeholder="Rechercher un nom ou une marque"
          aria-label="Rechercher un produit"
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-[#d8d2c8] bg-white px-4 text-base"
        />
        {f !== "tous" && <input type="hidden" name="f" value={f} />}
        <button type="submit" className="min-h-12 rounded-xl bg-[#173c32] px-5 font-semibold text-white">
          Chercher
        </button>
      </form>

      <nav aria-label="Filtres" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {FILTRES.map((x) => (
          <Link
            key={x.id}
            href={lien(x.id)}
            aria-current={f === x.id ? "true" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${f === x.id ? "border-[#173c32] bg-[#173c32] text-white" : "border-[#d8d2c8] bg-white"}`}
          >
            {x.label}
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-sm text-[#5b564e]">
        {liste.length} produit{liste.length > 1 ? "s" : ""}
      </p>

      {liste.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-[#5b564e]">Aucun produit ne correspond.</p>
      ) : (
        <>
          {/* Mobile : cartes */}
          <ul className="mt-3 grid gap-3 md:hidden">
            {liste.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/produits/${p.id}`} className="block rounded-2xl bg-white p-4 shadow-sm active:bg-[#f1ede6]">
                  <span className="block text-xs uppercase tracking-wide text-[#5b564e]">{p.brand || "Sans marque"} · {categorie.get(p.category_id ?? "") ?? "—"}</span>
                  <span className="mt-1 block font-medium">{p.name}</span>
                  <span className="mt-2 flex items-center justify-between gap-3">
                    <span className="font-semibold">{p.price_xof != null ? formatPrice(p.price_xof) : "Prix bientôt disponible"}</span>
                    <span className="text-sm text-[#5b564e]">{p.stock == null ? "Disponible" : p.stock === 0 ? "Rupture" : `Stock : ${p.stock}`}</span>
                  </span>
                  <span className="mt-2 block">
                    <Etat p={p} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {/* PC : tableau */}
          <div className="mt-3 hidden overflow-hidden rounded-2xl bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ede8e0] bg-[#faf8f4] text-xs uppercase tracking-wide text-[#5b564e]">
                <tr>
                  <th className="px-4 py-3 font-medium">Produit</th>
                  <th className="px-4 py-3 font-medium">Marque</th>
                  <th className="px-4 py-3 font-medium">Catégorie</th>
                  <th className="px-4 py-3 font-medium">Prix</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">État</th>
                </tr>
              </thead>
              <tbody>
                {liste.map((p) => (
                  <tr key={p.id} className="border-b border-[#f1ede6] last:border-0 hover:bg-[#faf8f4]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/produits/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{p.brand || "—"}</td>
                    <td className="px-4 py-3">{categorie.get(p.category_id ?? "") ?? "—"}</td>
                    <td className="px-4 py-3">{p.price_xof != null ? formatPrice(p.price_xof) : "—"}</td>
                    <td className="px-4 py-3">{p.stock == null ? "Disponible" : p.stock === 0 ? "Rupture" : p.stock}</td>
                    <td className="px-4 py-3">
                      <Etat p={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
