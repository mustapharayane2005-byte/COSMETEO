export type Cellule = string | number | null | undefined;

/**
 * Cellule CSV (séparateur « ; »). Les textes saisis par les clients qui commencent par = @ (ou +/- hors numéro de téléphone)
 * sont précédés d'une apostrophe : Excel ne les exécute pas comme une formule.
 */
function cellule(v: Cellule): string {
  if (v == null) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=@\t\r]/.test(s)) s = `'${s}`;
  else if (typeof v === "string" && /^[+-]/.test(s) && !/^[+-]?[\d\s.()-]+$/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV lisible par Excel en français : UTF-8 avec BOM, séparateur point-virgule, fins de ligne CRLF. */
export function versCsv(entetes: string[], lignes: Cellule[][]): string {
  return "﻿" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n") + "\r\n";
}
