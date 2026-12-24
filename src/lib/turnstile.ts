const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type VerificationTurnstile = "ok" | "refusee" | "indisponible";

/**
 * Vérifie côté serveur le jeton Turnstile (anti-robot) auprès de Cloudflare. Un jeton ne sert qu'une fois.
 * - « ok » : jeton valide (ou, hors production seulement, clé secrète absente).
 * - « indisponible » : clé secrète absente en production (jamais de commande sans vérification).
 * - « refusee » : jeton absent ou refusé, ou Cloudflare injoignable : dans le doute, on refuse.
 * TURNSTILE_SECRET_KEY ne doit jamais être préfixée NEXT_PUBLIC_.
 */
export async function verifierTurnstile(jeton: unknown, ip?: string | null): Promise<VerificationTurnstile> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return process.env.NODE_ENV === "production" ? "indisponible" : "ok";
  if (typeof jeton !== "string" || !jeton || jeton.length > 2048) return "refusee";
  try {
    const corps = new URLSearchParams({ secret, response: jeton });
    if (ip) corps.set("remoteip", ip);
    const reponse = await fetch(SITEVERIFY, { method: "POST", body: corps, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!reponse.ok) return "refusee";
    const resultat = (await reponse.json()) as { success?: boolean };
    return resultat.success === true ? "ok" : "refusee";
  } catch {
    return "refusee";
  }
}
