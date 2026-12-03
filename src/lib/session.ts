import "server-only";

import { cookies } from "next/headers";

import {
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  signSessionToken,
} from "./session-token";

const cookieOptions = {
  httpOnly: true, // illisible par JavaScript : un XSS ne peut pas voler le jeton
  secure: process.env.NODE_ENV === "production", // HTTPS uniquement en production
  sameSite: "lax" as const, // limite le CSRF
  path: "/",
};

/** À appeler après avoir vérifié les identifiants (Server Action ou Route Handler). */
export async function createSession(userId: string): Promise<void> {
  const token = await signSessionToken(userId);

  (await cookies()).set(SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function deleteSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
