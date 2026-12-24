/** Périodes du tableau de bord et des exports. Fuseau Africa/Porto-Novo : UTC+1 toute l'année (pas d'heure d'été). */
const DECALAGE_MS = 3_600_000;
const JOUR_MS = 86_400_000;

export const PRESETS = [
  { id: "auj", label: "Aujourd'hui" },
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "mois", label: "Ce mois" },
  { id: "perso", label: "Personnalisée" },
] as const;
export type PresetId = (typeof PRESETS)[number]["id"];

export type Periode = {
  id: PresetId;
  /** Premier et dernier jour inclus (AAAA-MM-JJ, heure de Porto-Novo). */
  debut: string;
  fin: string;
  /** Bornes en UTC pour les requêtes : [debutISO, finISO[ */
  debutISO: string;
  finISO: string;
  libelle: string;
};

/** Jour (AAAA-MM-JJ) à Porto-Novo d'un instant. */
export const jourLocal = (d: Date | string) => new Date(new Date(d).getTime() + DECALAGE_MS).toISOString().slice(0, 10);

export const ajouterJours = (jour: string, n: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10);

/** Minuit à Porto-Novo, exprimé en UTC. */
const minuitUTC = (jour: string) => new Date(Date.parse(`${jour}T00:00:00Z`) - DECALAGE_MS).toISOString();

const jourValide = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

/** jj/mm/aaaa */
export const jourFr = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}/${jour.slice(0, 4)}`;

type Params = { p?: string | string[]; debut?: string | string[]; fin?: string | string[] };
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function resoudrePeriode(sp: Params, maintenant = new Date()): Periode {
  const aujourdhui = jourLocal(maintenant);
  const demande = PRESETS.find((x) => x.id === un(sp.p))?.id ?? "7j";
  let id: PresetId = demande;
  let debut = aujourdhui;
  let fin = aujourdhui;

  if (id === "7j") debut = ajouterJours(aujourdhui, -6);
  else if (id === "30j") debut = ajouterJours(aujourdhui, -29);
  else if (id === "mois") debut = `${aujourdhui.slice(0, 8)}01`;
  else if (id === "perso") {
    const d = un(sp.debut);
    const f = un(sp.fin);
    const ok = jourValide(d) && jourValide(f) && d <= f && Date.parse(f) - Date.parse(d) <= 365 * JOUR_MS;
    if (ok) {
      debut = d;
      fin = f;
    } else {
      // Dates absentes ou invalides : retour aux 7 derniers jours.
      id = "7j";
      debut = ajouterJours(aujourdhui, -6);
    }
  }
  const libelle = debut === fin ? jourFr(debut) : `du ${jourFr(debut)} au ${jourFr(fin)}`;
  return { id, debut, fin, debutISO: minuitUTC(debut), finISO: minuitUTC(ajouterJours(fin, 1)), libelle };
}

/** Liste des jours de la période (inclus). */
export function jours(p: Periode): string[] {
  const out: string[] = [];
  for (let j = p.debut; j <= p.fin; j = ajouterJours(j, 1)) out.push(j);
  return out;
}

/** jj/mm/aaaa hh:mm à Porto-Novo (CSV). */
export function dateHeureFr(iso: string): string {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Porto-Novo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}/${g("month")}/${g("year")} ${g("hour")}:${g("minute")}`;
}

/** Instant (ISO) situé 24 h avant maintenant : seuil des commandes « Nouvelle » en retard. */
export const ilYa24h = () => new Date(Date.now() - 24 * 3_600_000).toISOString();
