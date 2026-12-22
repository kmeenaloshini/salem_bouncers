import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/server/config/env";
import { hashPassword } from "@/server/auth/password";
import { SESSION_COOKIE, signSession } from "@/server/auth/session";
import { rateLimited } from "@/server/lib/errors";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  enforceLoginIpRateLimit: vi.fn(),
  enforceLoginAccountRateLimit: vi.fn(),
  getDashboard: vi.fn(),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
      update: mocks.update,
    },
  },
}));

vi.mock("@/server/rate-limit/auth-rate-limit", () => ({
  hashAuthIdentifier: (kind: string, value: string) => `${kind}:${value}`,
  enforceLoginIpRateLimit: mocks.enforceLoginIpRateLimit,
  enforceLoginAccountRateLimit: mocks.enforceLoginAccountRateLimit,
}));

vi.mock("@/server/modules/dashboard/dashboard.admin.service", () => ({
  dashboardAdminService: {
    getDashboard: mocks.getDashboard,
  },
}));

import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { GET as dashboardRoute } from "@/app/api/admin/dashboard/route";

const ADMIN_ID = "550e8400-e29b-41d4-a716-446655440000";
const TEST_SECRET = "integration-auth-secret-32-chars-minimum!";
let passwordHash = "";

describe("auth routes and real admin-guard", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    resetEnvCache();
    process.env.AUTH_SECRET = TEST_SECRET;
    passwordHash = await hashPassword("AdminPass#2026");
    mocks.enforceLoginIpRateLimit.mockResolvedValue(undefined);
    mocks.enforceLoginAccountRateLimit.mockResolvedValue(undefined);
    mocks.update.mockResolvedValue({});
    mocks.getDashboard.mockResolvedValue({ filter: { preset: "30d" } });
  });

  afterEach(() => {
    delete process.env.AUTH_SECRET;
    resetEnvCache();
  });

  it("logs in a valid active admin, normalizes email, updates lastLoginAt, and sets HttpOnly cookie", async () => {
    mocks.findUnique.mockResolvedValue({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      passwordHash,
      role: "ADMIN",
      isActive: true,
      sessionVersion: 1,
    });

    const req = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ email: "  ADMIN@SalemBouncers.com ", password: "AdminPass#2026" }),
    });

    const res = await loginRoute(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.user).toEqual({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
    });
    expect(JSON.stringify(json)).not.toContain(passwordHash);
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "admin@salembouncers.com" } }),
    );
    expect(mocks.update).toHaveBeenCalledTimes(1);

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Max-Age=28800");
  });

  it("returns generic 401 for wrong password and unknown email, and 422 for missing fields", async () => {
    mocks.findUnique.mockResolvedValue({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      passwordHash,
      role: "ADMIN",
      isActive: true,
      sessionVersion: 1,
    });

    const wrongPwRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@salembouncers.com", password: "WrongPassword!" }),
      }),
    );
    const wrongPwJson = await wrongPwRes.json();
    expect(wrongPwRes.status).toBe(401);
    expect(wrongPwJson.success).toBe(false);

    mocks.findUnique.mockResolvedValueOnce(null);
    const unknownRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nobody@salembouncers.com", password: "SomePassword!" }),
      }),
    );
    const unknownJson = await unknownRes.json();
    expect(unknownRes.status).toBe(401);
    expect(unknownJson.error.message).toBe(wrongPwJson.error.message);

    const missingRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "", password: "" }),
      }),
    );
    const missingJson = await missingRes.json();
    expect(missingRes.status).toBe(422);
    expect(missingJson.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects inactive admins on login (401), non-admin roles (403), and rate-limited logins (429)", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Inactive Admin",
      passwordHash,
      role: "ADMIN",
      isActive: false,
      sessionVersion: 1,
    });

    const inactiveRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@salembouncers.com", password: "AdminPass#2026" }),
      }),
    );
    expect(inactiveRes.status).toBe(401);

    mocks.findUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "staff@salembouncers.com",
      name: "Non Admin",
      passwordHash,
      role: "STAFF",
      isActive: true,
      sessionVersion: 1,
    });

    const nonAdminRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "staff@salembouncers.com", password: "AdminPass#2026" }),
      }),
    );
    expect(nonAdminRes.status).toBe(403);

    mocks.enforceLoginAccountRateLimit.mockRejectedValueOnce(rateLimited(900));
    const throttledRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@salembouncers.com", password: "AdminPass#2026" }),
      }),
    );
    expect(throttledRes.status).toBe(429);
  });

  it("protects /api/auth/me and /api/admin/dashboard against missing, invalid, expired, modified, inactive, mismatched sessionVersion, and non-admin sessions", async () => {
    const validToken = await signSession({
      sub: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 2,
    });

    // Missing session -> 401
    expect((await meRoute(new NextRequest("http://localhost:3000/api/auth/me"))).status).toBe(401);
    expect(
      (await dashboardRoute(new NextRequest("http://localhost:3000/api/admin/dashboard"))).status,
    ).toBe(401);

    // Invalid JWT -> 401
    expect(
      (
        await meRoute(
          new NextRequest("http://localhost:3000/api/auth/me", {
            headers: { cookie: `${SESSION_COOKIE}=invalid.jwt.token` },
          }),
        )
      ).status,
    ).toBe(401);

    // Expired JWT -> 401
    const expiredToken = await new SignJWT({
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 2,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(ADMIN_ID)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 10)
      .setIssuer("salem-bouncers")
      .sign(new TextEncoder().encode(TEST_SECRET));
    expect(
      (
        await meRoute(
          new NextRequest("http://localhost:3000/api/auth/me", {
            headers: { cookie: `${SESSION_COOKIE}=${expiredToken}` },
          }),
        )
      ).status,
    ).toBe(401);

    // Modified JWT -> 401
    const modifiedToken = `${validToken.slice(0, -4)}zzzz`;
    expect(
      (
        await meRoute(
          new NextRequest("http://localhost:3000/api/auth/me", {
            headers: { cookie: `${SESSION_COOKIE}=${modifiedToken}` },
          }),
        )
      ).status,
    ).toBe(401);

    // Session version mismatch -> 401
    mocks.findUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      isActive: true,
      sessionVersion: 3,
    });
    expect(
      (
        await meRoute(
          new NextRequest("http://localhost:3000/api/auth/me", {
            headers: { cookie: `${SESSION_COOKIE}=${validToken}` },
          }),
        )
      ).status,
    ).toBe(401);

    // Inactive admin -> 401
    mocks.findUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      isActive: false,
      sessionVersion: 2,
    });
    expect(
      (
        await dashboardRoute(
          new NextRequest("http://localhost:3000/api/admin/dashboard", {
            headers: { cookie: `${SESSION_COOKIE}=${validToken}` },
          }),
        )
      ).status,
    ).toBe(401);

    // Non-admin role -> 403
    mocks.findUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Staff User",
      role: "STAFF",
      isActive: true,
      sessionVersion: 2,
    });
    expect(
      (
        await dashboardRoute(
          new NextRequest("http://localhost:3000/api/admin/dashboard", {
            headers: { cookie: `${SESSION_COOKIE}=${validToken}` },
          }),
        )
      ).status,
    ).toBe(403);

    // Valid active admin -> 200 on /me and /api/admin/dashboard
    mocks.findUnique.mockResolvedValue({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      isActive: true,
      sessionVersion: 2,
    });

    const meRes = await meRoute(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE}=${validToken}` },
      }),
    );
    const meJson = await meRes.json();
    expect(meRes.status).toBe(200);
    expect(meJson.success).toBe(true);
    expect(meJson.data.user).toEqual({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
    });

    const dashRes = await dashboardRoute(
      new NextRequest("http://localhost:3000/api/admin/dashboard", {
        headers: { cookie: `${SESSION_COOKIE}=${validToken}` },
      }),
    );
    expect(dashRes.status).toBe(200);
  });

  it("clears the session cookie on POST /api/auth/logout", async () => {
    const res = await logoutRoute(
      new NextRequest("http://localhost:3000/api/auth/logout", { method: "POST" }),
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.loggedOut).toBe(true);

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE}=;`);
    expect(setCookie).toContain("Max-Age=0");
  });
});
