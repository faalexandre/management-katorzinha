import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  SESSION_COOKIE,
  verifySessionToken,
  type SessionPayload,
} from "./session-token";

/**
 * Data Access Layer : point d'entrée unique pour savoir *qui* fait la requête.
 * `cache` mémorise le résultat pendant un même rendu (une seule vérification).
 */
export const getSession = cache(
  async (): Promise<SessionPayload | null> => {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;

    return verifySessionToken(token);
  },
);

/**
 * Pour les pages et Server Components : redirige les visiteurs non connectés.
 * (Dans un Route Handler, utilisez plutôt `requireSession` de `lib/api.ts`,
 * qui répond 401 au lieu de rediriger.)
 *
 * NB : la page `/login` reste à créer avant d'utiliser cette fonction.
 */
export async function verifySession(): Promise<SessionPayload> {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return session;
}
