import { SignJWT } from "jose";
import { afterEach, describe, expect, it } from "vitest";
import { resolveSafeAdminNext } from "@/lib/auth-redirect";
import { parseEnv } from "@/server/config/env";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/server/auth/password";
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  extractCookieValue,
  isCookieSecure,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  signSession,
  verifySession,
} from "@/server/auth/session";

const TEST_SECRET = "test-auth-secret-with-at-least-32-chars!!";
const ORIGINAL_AUTH_SECRET = process.env.AUTH_SECRET;
const ORIGINAL_COOKIE_SECURE = process.env.COOKIE_SECURE;
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

afterEach(() => {
  if (ORIGINAL_AUTH_SECRET === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = ORIGINAL_AUTH_SECRET;

  if (ORIGINAL_COOKIE_SECURE === undefined) delete process.env.COOKIE_SECURE;
  else process.env.COOKIE_SECURE = ORIGINAL_COOKIE_SECURE;

  (process.env as Record<string, string | undefined>).NODE_ENV = ORIGINAL_NODE_ENV;
});

describe("password hashing & verification", () => {
  it("hashes with random salts and verifies matching vs wrong passwords", async () => {
    const hashA = await hashPassword("StrongPass!2026");
    const hashB = await hashPassword("StrongPass!2026");
    expect(hashA).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(hashA).not.toBe(hashB);

    await expect(verifyPassword("StrongPass!2026", hashA)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass!2026", hashA)).resolves.toBe(false);
    await expect(verifyPassword("", hashA)).resolves.toBe(false);
    await expect(verifyPassword("StrongPass!2026", "not-a-valid-hash")).resolves.toBe(false);
  });

  it("can execute dummy hash verification cleanly without matching real passwords", async () => {
    await expect(verifyPassword("SomeRandomPassword!1", DUMMY_PASSWORD_HASH)).resolves.toBe(false);
  });
});

describe("session JWT signing, verification & cookie config", () => {
  it("signs and verifies a valid HS256 token with required claims", async () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    const token = await signSession({
      sub: "550e8400-e29b-41d4-a716-446655440000",
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 2,
    });

    const verified = await verifySession(token);
    expect(verified).toEqual({
      sub: "550e8400-e29b-41d4-a716-446655440000",
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 2,
    });
  });

  it("rejects invalid, modified, expired, and wrong-issuer JWTs", async () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    const token = await signSession({
      sub: "550e8400-e29b-41d4-a716-446655440000",
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 1,
    });

    // Modified signature / payload
    const parts = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: "550e8400-e29b-41d4-a716-446655440000", email: "evil@x.com", name: "X", role: "ADMIN", sessionVersion: 1 }),
    ).toString("base64url");
    await expect(verifySession(`${parts[0]}.${tamperedPayload}.${parts[2]}`)).resolves.toBeNull();
    await expect(verifySession("not.a.jwt")).resolves.toBeNull();

    // Expired JWT
    const expired = await new SignJWT({
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("550e8400-e29b-41d4-a716-446655440000")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .setIssuer("salem-bouncers")
      .sign(new TextEncoder().encode(TEST_SECRET));
    await expect(verifySession(expired)).resolves.toBeNull();

    // Wrong issuer
    const wrongIssuer = await new SignJWT({
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("550e8400-e29b-41d4-a716-446655440000")
      .setIssuedAt()
      .setExpirationTime("1h")
      .setIssuer("other-app")
      .sign(new TextEncoder().encode(TEST_SECRET));
    await expect(verifySession(wrongIssuer)).resolves.toBeNull();
  });

  it("builds secure session cookies and clears them properly", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.COOKIE_SECURE;
    expect(isCookieSecure()).toBe(true);

    const cookie = buildSessionCookie("jwt-value");
    expect(cookie).toEqual({
      name: SESSION_COOKIE,
      value: "jwt-value",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });

    process.env.COOKIE_SECURE = "false";
    expect(isCookieSecure()).toBe(false);

    const cleared = buildClearedSessionCookie();
    expect(cleared.name).toBe(SESSION_COOKIE);
    expect(cleared.value).toBe("");
    expect(cleared.maxAge).toBe(0);
    expect(cleared.httpOnly).toBe(true);
    expect(cleared.sameSite).toBe("lax");
    expect(cleared.path).toBe("/");

    expect(extractCookieValue(`foo=1; ${SESSION_COOKIE}=abc.def.ghi; bar=2`, SESSION_COOKIE)).toBe(
      "abc.def.ghi",
    );
  });
});

describe("safe redirect and env validation", () => {
  it("allows internal /admin/ paths and rejects external or protocol-relative redirects", () => {
    expect(resolveSafeAdminNext("/admin/bookings")).toBe("/admin/bookings");
    expect(resolveSafeAdminNext("/admin/enquiries?status=NEW")).toBe("/admin/enquiries?status=NEW");
    expect(resolveSafeAdminNext("https://evil.example/admin")).toBe("/admin/dashboard");
    expect(resolveSafeAdminNext("//evil.example/admin")).toBe("/admin/dashboard");
    expect(resolveSafeAdminNext("/\\evil.example")).toBe("/admin/dashboard");
    expect(resolveSafeAdminNext("/customer/booking")).toBe("/admin/dashboard");
    expect(resolveSafeAdminNext("/admin/login?next=/admin/bookings")).toBe("/admin/dashboard");
    expect(resolveSafeAdminNext(null)).toBe("/admin/dashboard");
  });

  it("validates AUTH_SECRET and COOKIE_SECURE in parseEnv", () => {
    const base = {
      DATABASE_URL: "postgresql://u:p@localhost:5432/db",
      RATE_LIMIT_HASH_SECRET: "r".repeat(32),
    };

    expect(() => parseEnv({ ...base, AUTH_SECRET: "too-short" })).toThrow();
    expect(() => parseEnv({ ...base, AUTH_SECRET: "r".repeat(32) })).toThrow();
    expect(() => parseEnv({ ...base, COOKIE_SECURE: "maybe" })).toThrow();

    const valid = parseEnv({
      ...base,
      AUTH_SECRET: "a".repeat(32),
      COOKIE_SECURE: "false",
    });
    expect(valid.AUTH_SECRET).toBe("a".repeat(32));
    expect(valid.COOKIE_SECURE).toBe(false);
  });
});
