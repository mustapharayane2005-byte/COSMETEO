const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Vérifie côté serveur le jeton Turnstile (anti-robot) auprès de Cloudflare. Un jeton ne sert qu'une fois.
 * Renvoie false si la clé secrète manque, si le jeton est absent ou refusé, ou si Cloudflare ne répond pas :
 * dans le doute, la demande est refusée. TURNSTILE_SECRET_KEY ne doit jamais être préfixée NEXT_PUBLIC_.
 */
export async function verifierTurnstile(jeton: unknown): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || typeof jeton !== "string" || !jeton || jeton.length > 2048) return false;
  try {
    const reponse = await fetch(SITEVERIFY, {
      method: "POST",
      body: new URLSearchParams({ secret, response: jeton }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!reponse.ok) return false;
    const resultat = (await reponse.json()) as { success?: boolean };
    return resultat.success === true;
  } catch {
    return false;
  }
}
