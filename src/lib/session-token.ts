import { SignJWT, jwtVerify } from "jose";

// Pas d'import de `next/headers` ici : ce module est aussi utilisé par
// `proxy.ts`, qui lit les cookies via `request.cookies`.
// Il ne doit être importé que par du code serveur (SESSION_SECRET n'existe pas
// côté navigateur : l'appel y échouerait volontairement).

export const SESSION_COOKIE = "session";
export const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60;

export type SessionPayload = { userId: string };

function getKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET est manquant ou trop court (32 caractères minimum).",
    );
  }

  return new TextEncoder().encode(secret);
}

/**
 * Signe un jeton de session (JWT HS256). Il est *signé*, pas chiffré : son
 * contenu est lisible, ne mettez jamais de donnée sensible dans le payload.
 */
export async function signSessionToken(
  userId: string,
  durationSeconds = SESSION_DURATION_SECONDS,
): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${durationSeconds}s`)
    .sign(getKey());
}

/** Vérifie signature et expiration. Renvoie `null` pour tout jeton invalide. */
export async function verifySessionToken(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getKey(), {
      algorithms: ["HS256"], // refuse « none » et tout autre algorithme
    });

    return typeof payload.userId === "string" && payload.userId
      ? { userId: payload.userId }
      : null;
  } catch {
    return null;
  }
}
