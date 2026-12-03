// @vitest-environment node
import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { signSessionToken, verifySessionToken } from "./session-token";

const SECRET = "a".repeat(32);

describe("jeton de session", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("un jeton signé est relu avec le bon userId", async () => {
    const token = await signSessionToken("user-1");

    expect(await verifySessionToken(token)).toEqual({ userId: "user-1" });
  });

  test("refuse l'absence de jeton", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });

  test("refuse un jeton modifié (signature invalide)", async () => {
    const token = await signSessionToken("user-1");
    const [header, , signature] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({ userId: "admin", exp: 9_999_999_999 }),
    ).toString("base64url");

    expect(await verifySessionToken(`${header}.${forgedPayload}.${signature}`)).toBeNull();
  });

  test("refuse un jeton signé avec un autre secret", async () => {
    const forged = await new SignJWT({ userId: "user-1" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("b".repeat(32)));

    expect(await verifySessionToken(forged)).toBeNull();
  });

  test("refuse un jeton expiré", async () => {
    const expired = await signSessionToken("user-1", -60);

    expect(await verifySessionToken(expired)).toBeNull();
  });

  test("refuse l'algorithme « none »", async () => {
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = `${encode({ alg: "none", typ: "JWT" })}.${encode({
      userId: "admin",
      exp: 9_999_999_999,
    })}.`;

    expect(await verifySessionToken(unsigned)).toBeNull();
  });

  test("refuse un jeton sans userId", async () => {
    const noUser = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));

    expect(await verifySessionToken(noUser)).toBeNull();
  });

  test("échoue franchement si SESSION_SECRET est absent ou trop court", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    await expect(signSessionToken("user-1")).rejects.toThrow(/SESSION_SECRET/);

    vi.stubEnv("SESSION_SECRET", "trop-court");
    await expect(signSessionToken("user-1")).rejects.toThrow(/SESSION_SECRET/);
  });
});
