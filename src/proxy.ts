import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "./lib/session-token";

/**
 * Filtre *optimiste* : refuse tôt les appels d'API sans session valide
 * (signature + expiration, sans accès à la base de données).
 *
 * Ce n'est PAS la protection principale : chaque Route Handler et chaque
 * Server Action doit revérifier la session et l'autorisation (voir `lib/api.ts`
 * et `lib/dal.ts`).
 *
 * Seul `/api/*` est concerné : les pages actuelles (données locales, sans
 * compte) restent accessibles. `/api/auth/*` (connexion, inscription) est public.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
