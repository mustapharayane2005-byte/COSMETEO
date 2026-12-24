import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Proxy (ex-middleware) limité à /admin : rafraîchit la session Supabase (cookies) et renvoie vers /admin/login sans session.
 * Première barrière seulement : chaque page et chaque Server Action revérifient l'utilisateur (requireRole : session ET rôle).
 */
export async function proxy(request: NextRequest) {
  const login = request.nextUrl.pathname === "/admin/login";
  const vers = (chemin: string) => NextResponse.redirect(new URL(chemin, request.url));
  const env = getSupabaseEnv();
  if (!env) return login ? NextResponse.next() : vers("/admin/login");

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user && !login) return vers("/admin/login");
  if (data.user && login) return vers("/admin");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
