import "server-only";

import type { z } from "zod";

import { getSession } from "./dal";
import type { SessionPayload } from "./session-token";

/** Résultat « soit une donnée, soit la réponse HTTP à renvoyer telle quelle ». */
export type Checked<T> =
  | { ok: true; data: T }
  | { ok: false; response: Response };

const MAX_BODY_BYTES = 16_000;

export function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * Pour les Route Handlers : répond 401 si la session est absente ou invalide.
 *
 *   const auth = await requireSession();
 *   if (!auth.ok) return auth.response;
 *   const { userId } = auth.data;   // jamais lu depuis le corps de la requête
 */
export async function requireSession(): Promise<Checked<SessionPayload>> {
  const session = await getSession();

  return session
    ? { ok: true, data: session }
    : { ok: false, response: jsonError(401, "unauthorized") };
}

/**
 * Lit et valide un corps JSON : taille limitée, JSON bien formé, conforme au
 * schéma. Les détails de validation ne sont pas renvoyés au client.
 */
export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
  maxBytes = MAX_BODY_BYTES,
): Promise<Checked<z.infer<T>>> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);

  if (declaredLength > maxBytes) {
    return { ok: false, response: jsonError(413, "payload too large") };
  }

  const text = await request.text();

  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, response: jsonError(413, "payload too large") };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: jsonError(400, "invalid json") };
  }

  const parsed = schema.safeParse(raw);

  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, response: jsonError(400, "invalid input") };
}
