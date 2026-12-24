import { requireRole } from "@/lib/admin/auth";
import { regrouperClients } from "@/lib/admin/clients";
import { versCsv, type Cellule } from "@/lib/admin/csv";
import { lirePages } from "@/lib/admin/data";
import { compteDansCA, paiementLabel, statutLabel, type OrderRow } from "@/lib/admin/orders";
import { dateHeureFr, resoudrePeriode } from "@/lib/admin/periode";

const TYPES = ["commandes", "lignes", "clients", "produits"] as const;
type Type = (typeof TYPES)[number];

type Commande = Pick<OrderRow, "order_number" | "created_at" | "customer_name" | "phone" | "address" | "status" | "payment_status" | "total_xof">;
type CommandeLignes = Pick<OrderRow, "order_number" | "status" | "payment_status"> & { order_items: { product_name: string; quantity: number; unit_price_xof: number }[] };
type Produit = { name: string; brand: string | null; price_xof: number | null; stock: number | null; is_active: boolean; category_id: string | null };

/** Export CSV (Excel en français). Réservé à l'admin connecté ; `commandes` et `lignes` suivent la période (?p=…&debut=…&fin=…). */
export async function GET(request: Request, { params }: { params: Promise<{ type: string }> }) {
  const { supabase } = await requireRole("admin");
  const { type } = await params;
  if (!TYPES.includes(type as Type)) return new Response("Export inconnu", { status: 404 });

  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const periode = resoudrePeriode(sp);
  // Par défaut, mêmes règles que le tableau de bord : ni annulées, ni remboursées, ni échouées. ?inclure=tout les ajoute.
  const tout = sp.inclure === "tout";

  let csv: string;
  let nom: string = type;
  try {
    if (type === "commandes") {
      const lignes = await lirePages<Commande>((a, b) =>
        supabase
          .from("orders")
          .select("order_number, created_at, customer_name, phone, address, status, payment_status, total_xof")
          .gte("created_at", periode.debutISO)
          .lt("created_at", periode.finISO)
          .order("created_at")
          .order("id")
          .range(a, b),
      );
      const gardees = tout ? lignes : lignes.filter(compteDansCA);
      csv = versCsv(
        ["Numéro", "Date", "Client", "Téléphone", "Adresse", "Statut", "Paiement", "Total (FCFA)"],
        gardees.map((o) => [o.order_number, dateHeureFr(o.created_at), o.customer_name, o.phone, o.address, statutLabel(o.status), paiementLabel(o.payment_status), o.total_xof]),
      );
      nom = `commandes${tout ? "-toutes" : ""}_${periode.debut}_${periode.fin}`;
    } else if (type === "lignes") {
      const commandes = await lirePages<CommandeLignes>((a, b) =>
        supabase
          .from("orders")
          .select("order_number, status, payment_status, order_items(product_name, quantity, unit_price_xof)")
          .gte("created_at", periode.debutISO)
          .lt("created_at", periode.finISO)
          .order("created_at")
          .order("id")
          .range(a, b),
      );
      const rows: Cellule[][] = (tout ? commandes : commandes.filter(compteDansCA)).flatMap((c) => c.order_items.map((i) => [c.order_number, i.product_name, i.quantity, i.unit_price_xof]));
      csv = versCsv(["Numéro", "Produit", "Quantité", "Prix unitaire (FCFA)"], rows);
      nom = `lignes-de-commande_${periode.debut}_${periode.fin}`;
    } else if (type === "clients") {
      const commandes = await lirePages<Pick<OrderRow, "customer_name" | "phone" | "status" | "payment_status" | "total_xof" | "created_at">>((a, b) =>
        supabase.from("orders").select("customer_name, phone, status, payment_status, total_xof, created_at").order("created_at", { ascending: false }).order("id").range(a, b),
      );
      const clients = regrouperClients(commandes).sort((x, y) => y.derniere.localeCompare(x.derniere));
      csv = versCsv(
        ["Nom", "Téléphone", "Nombre de commandes", "Total dépensé (FCFA)", "Dernière commande"],
        clients.map((c) => [c.nom, c.phone, c.commandes, c.depense, dateHeureFr(c.derniere)]),
      );
      nom = "clients";
    } else {
      const [produits, cats] = await Promise.all([
        lirePages<Produit>((a, b) => supabase.from("products").select("name, brand, price_xof, stock, is_active, category_id").order("name").order("id").range(a, b)),
        supabase.from("categories").select("id, name"),
      ]);
      const categorie = new Map((cats.data ?? []).map((c) => [c.id as string, c.name as string]));
      csv = versCsv(
        ["Nom", "Marque", "Catégorie", "Prix (FCFA)", "Stock", "Visible"],
        produits.map((p) => [p.name, p.brand, categorie.get(p.category_id ?? "") ?? "", p.price_xof, p.stock == null ? "Disponible" : p.stock, p.is_active ? "Oui" : "Non"]),
      );
      nom = "produits";
    }
  } catch {
    return new Response("Export impossible pour le moment. Reconnectez-vous puis réessayez.", { status: 500 });
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cosmeteo_${nom}.csv"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
