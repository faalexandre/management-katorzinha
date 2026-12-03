// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { cookieStore } = vi.hoisted(() => ({
  cookieStore: { set: vi.fn(), delete: vi.fn() },
}));

vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));

async function loadSession(nodeEnv: string) {
  // `secure` est calculé au chargement du module : on le recharge par NODE_ENV.
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  return import("./session");
}

describe("cookie de session", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "a".repeat(32));
    cookieStore.set.mockClear();
    cookieStore.delete.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("est HttpOnly, SameSite=Lax et limité dans le temps", async () => {
    const { createSession } = await loadSession("development");

    await createSession("user-1");

    const [name, token, options] = cookieStore.set.mock.calls[0];
    expect(name).toBe("session");
    expect(typeof token).toBe("string");
    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
  });

  test("n'est transmis qu'en HTTPS en production", async () => {
    const { createSession } = await loadSession("production");

    await createSession("user-1");

    expect(cookieStore.set.mock.calls[0][2]).toMatchObject({ secure: true });
  });

  test("la déconnexion supprime le cookie", async () => {
    const { deleteSession } = await loadSession("development");

    await deleteSession();

    expect(cookieStore.delete).toHaveBeenCalledWith("session");
  });
});
