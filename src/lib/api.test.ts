// @vitest-environment node
import { z } from "zod";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { readJson, requireSession, type Checked } from "./api";
import { signSessionToken } from "./session-token";

const { cookieJar } = vi.hoisted(() => ({
  cookieJar: {} as Record<string, string>,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name in cookieJar ? { name, value: cookieJar[name] } : undefined,
  }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

// Le projet n'est pas en mode strict : l'union « ok / response » ne se réduit pas seule.
function responseOf(result: Checked<unknown>): Response {
  if ("response" in result) return result.response;
  throw new Error("réponse d'erreur attendue");
}

function statusOf(result: Checked<unknown>): number | null {
  return "response" in result ? result.response.status : null;
}

function jsonRequest(body: string, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/test", {
    method: "POST",
    body,
    headers,
  });
}

describe("requireSession", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "a".repeat(32));
    for (const key of Object.keys(cookieJar)) delete cookieJar[key];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("répond 401 sans cookie de session", async () => {
    const result = await requireSession();

    expect(statusOf(result)).toBe(401);
    expect(await responseOf(result).json()).toEqual({ error: "unauthorized" });
  });

  test("répond 401 avec un cookie falsifié", async () => {
    cookieJar.session = "faux.jeton.falsifie";

    const result = await requireSession();

    expect(statusOf(result)).toBe(401);
  });

  test("renvoie l'identité tirée de la session avec un cookie valide", async () => {
    cookieJar.session = await signSessionToken("user-1");

    const result = await requireSession();

    expect(result).toEqual({ ok: true, data: { userId: "user-1" } });
  });
});

describe("readJson", () => {
  const Schema = z.strictObject({ name: z.string().min(1) });

  test("renvoie les données valides", async () => {
    const result = await readJson(jsonRequest('{"name":"Ana"}'), Schema);

    expect(result).toEqual({ ok: true, data: { name: "Ana" } });
  });

  test("répond 400 pour un JSON mal formé", async () => {
    const result = await readJson(jsonRequest("{pas du json"), Schema);

    expect(statusOf(result)).toBe(400);
  });

  test("répond 400 sans détailler les erreurs de validation", async () => {
    const result = await readJson(jsonRequest('{"name":""}'), Schema);

    expect(statusOf(result)).toBe(400);
    expect(await responseOf(result).json()).toEqual({ error: "invalid input" });
  });

  test("répond 400 pour un champ inconnu", async () => {
    const result = await readJson(jsonRequest('{"name":"Ana","userId":"x"}'), Schema);

    expect(statusOf(result)).toBe(400);
  });

  test("répond 413 quand le corps dépasse la limite (en-tête content-length)", async () => {
    const result = await readJson(
      jsonRequest('{"name":"Ana"}', { "content-length": "999999" }),
      Schema,
    );

    expect(statusOf(result)).toBe(413);
  });

  test("répond 413 quand le corps réel dépasse la limite", async () => {
    const result = await readJson(jsonRequest(`{"name":"${"x".repeat(200)}"}`), Schema, 50);

    expect(statusOf(result)).toBe(413);
  });
});
