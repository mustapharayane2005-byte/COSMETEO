// Génère supabase/seed_catalogue.sql depuis src/data/products.json (+ images provisoires de products.csv).
// Usage : npm run seed:sql, puis coller le fichier dans l'éditeur SQL de Supabase.
// Relancer le fichier SQL est sans danger : ON CONFLICT DO NOTHING ne touche jamais aux lignes déjà modifiées dans l'admin.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const products = JSON.parse(readFileSync(join(root, "src/data/products.json"), "utf8"));

// Familles de la boutique (src/data/categories.ts), lues sans dépendance TypeScript.
const catSrc = readFileSync(join(root, "src/data/categories.ts"), "utf8");
const familles = [...catSrc.matchAll(/slug: "([^"]+)",\r?\n\s+name: "([^"]+)",\r?\n\s+href: "\/boutique\//g)].map((m) => ({ slug: m[1], name: m[2] }));
const slugsConnus = new Set(familles.map((f) => f.slug));

// Images provisoires (colonne image_provisoire de products.csv), par numéro de catalogue.
const csv = readFileSync(join(root, "products.csv"), "utf8").replace(/^﻿/, "");
const provisoires = new Map();
{
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (q) {
      if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ";") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== "")) rows.push(row);
  const head = rows[0].map((h) => h.trim());
  const iId = head.indexOf("id"), iImg = head.indexOf("image_provisoire");
  for (const r of rows.slice(1)) if ((r[iImg] ?? "").trim()) provisoires.set((r[iId] ?? "").trim(), r[iImg].trim());
}

const str = (v) => (v == null || v === "" ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);
const int = (v) => (v == null || v === "" ? "NULL" : String(Number(v)));
const arr = (list) => `ARRAY[${(list ?? []).map(str).join(", ")}]::text[]`;

for (const p of products) {
  if (!slugsConnus.has(p.famille)) throw new Error(`${p.id} : famille inconnue « ${p.famille} »`);
}

const out = [];
out.push("-- Catalogue COSMETEO : généré par `npm run seed:sql` (scripts/build-seed-sql.mjs). Ne pas modifier à la main.");
out.push("-- Sans danger à relancer : ON CONFLICT DO NOTHING (aucune ligne existante n'est écrasée).");
out.push("BEGIN;", "");
out.push("INSERT INTO categories (name, slug) VALUES");
out.push(familles.map((f) => `  (${str(f.name)}, ${str(f.slug)})`).join(",\n"));
out.push("ON CONFLICT (slug) DO NOTHING;", "");

const cols = "legacy_id, name, slug, brand, format, category_id, also_in, sub_category, skin_type, hair_type, concern, price_xof, old_price_xof, badge, to_verify, image_url, image_provisional, description, is_active, stock";
for (const p of products) {
  const t = p.tags ?? {};
  out.push(
    `INSERT INTO products (${cols}) VALUES (` +
      [
        str(p.id),
        str(p.name),
        str(p.slug),
        str(p.brand),
        str(p.format),
        `(SELECT id FROM categories WHERE slug = ${str(p.famille)})`,
        arr(p.aussiDans),
        str(t.sous_categorie?.[0]),
        arr(t.type_peau),
        arr(t.type_cheveux),
        arr(t.preoccupation),
        int(p.price),
        int(p.oldPrice),
        str(p.badge),
        p.tagsAVerifier ? "true" : "false",
        str(p.image),
        str(provisoires.get(p.id)),
        str(p.description),
        "true",
        "NULL",
      ].join(", ") +
      ") ON CONFLICT (legacy_id) DO NOTHING;",
  );
}
out.push("", "COMMIT;", "");

mkdirSync(join(root, "supabase"), { recursive: true });
const sql = out.join("\n");
writeFileSync(join(root, "supabase/seed_catalogue.sql"), sql);

const nbInsert = (sql.match(/^INSERT INTO products /gm) ?? []).length;
const avecPrix = products.filter((p) => p.price != null).length;
console.log(`${nbInsert} produit(s) dans supabase/seed_catalogue.sql (${avecPrix} avec prix, ${products.length - avecPrix} sans prix) ; ${familles.length} catégorie(s).`);
if (nbInsert !== products.length) { console.error("Écart entre le JSON et le SQL"); process.exit(1); }
