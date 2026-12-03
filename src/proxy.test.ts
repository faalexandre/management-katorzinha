// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { proxy } from "./proxy";
import { signSessionToken } from "./lib/session-token";

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie: `session=${cookie}` } : {},
  });
}

describe("proxy (filtre optimiste de /api)", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "a".repeat(32));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("répond 401 à un appel d'API sans session", async () => {
    const response = await proxy(request("/api/expenses"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  test("répond 401 avec un jeton falsifié", async () => {
    const response = await proxy(request("/api/expenses", "faux.jeton.falsifie"));

    expect(response.status).toBe(401);
  });

  test("laisse passer un appel d'API avec une session valide", async () => {
    const token = await signSessionToken("user-1");
    const response = await proxy(request("/api/expenses", token));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  test("laisse passer /api/auth/* sans session (connexion, inscription)", async () => {
    const response = await proxy(request("/api/auth/login"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
