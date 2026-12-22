import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

function extractSessionCookieFromSetCookie(setCookie: string | null, name: string): string | null {
  if (!setCookie) return null;
  const match = new RegExp(`${name}=([^;]+)`).exec(setCookie);
  return match ? `${name}=${match[1]}` : null;
}

describe.skipIf(shouldSkip)("admin authentication & protected routes (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let hashPassword: typeof import("@/server/auth/password").hashPassword;
  let SESSION_COOKIE: typeof import("@/server/auth/session").SESSION_COOKIE;
  let resetEnvCache: typeof import("@/server/config/env").resetEnvCache;
  let loginRoute: typeof import("@/app/api/auth/login/route").POST;
  let logoutRoute: typeof import("@/app/api/auth/logout/route").POST;
  let meRoute: typeof import("@/app/api/auth/me/route").GET;
  let enquiriesRoute: typeof import("@/app/api/admin/enquiries/route").GET;
  let bookingsRoute: typeof import("@/app/api/admin/bookings/route").GET;

  const prefix = `authtest${Date.now()}`;
  const adminEmail = `${prefix}@salembouncers.test`;
  let adminId = "";
  let sessionCookieHeader = "";

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    process.env.AUTH_SECRET = "integration-test-auth-secret-32-chars-min!!";

    ({ prisma } = await import("@/server/db/prisma"));
    ({ hashPassword } = await import("@/server/auth/password"));
    ({ SESSION_COOKIE } = await import("@/server/auth/session"));
    ({ resetEnvCache } = await import("@/server/config/env"));
    resetEnvCache();

    ({ POST: loginRoute } = await import("@/app/api/auth/login/route"));
    ({ POST: logoutRoute } = await import("@/app/api/auth/logout/route"));
    ({ GET: meRoute } = await import("@/app/api/auth/me/route"));
    ({ GET: enquiriesRoute } = await import("@/app/api/admin/enquiries/route"));
    ({ GET: bookingsRoute } = await import("@/app/api/admin/bookings/route"));

    const passwordHash = await hashPassword("AuthIntegration#2026");
    const created = await prisma.user.create({
      data: {
        email: adminEmail,
        name: "Integration Admin",
        passwordHash,
        role: "ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
    });
    adminId = created.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    if (adminId) {
      await prisma.user.deleteMany({ where: { id: adminId } });
    }
    await prisma.rateLimitBucket.deleteMany({ where: { key: { startsWith: "rl:auth:" } } });
    await prisma.$disconnect();
  });

  it("rejects wrong password and unknown email with generic 401", async () => {
    const wrongRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: "WrongPassword#2026" }),
      }),
    );
    expect(wrongRes.status).toBe(401);
    const wrongJson = await wrongRes.json();

    const unknownRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: `missing-${prefix}@salembouncers.test`, password: "WrongPassword#2026" }),
      }),
    );
    expect(unknownRes.status).toBe(401);
    const unknownJson = await unknownRes.json();
    expect(unknownJson.error.message).toBe(wrongJson.error.message);
  });

  it("logs in a valid admin, updates lastLoginAt, and grants access to /api/auth/me, /api/admin/enquiries, and /api/admin/bookings", async () => {
    const loginRes = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail.toUpperCase(), password: "AuthIntegration#2026" }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.success).toBe(true);
    expect(loginJson.data.user.email).toBe(adminEmail);

    const cookieHeader = extractSessionCookieFromSetCookie(
      loginRes.headers.get("set-cookie"),
      SESSION_COOKIE,
    );
    expect(cookieHeader).toBeTruthy();
    sessionCookieHeader = cookieHeader!;

    const dbUser = await prisma.user.findUnique({ where: { id: adminId } });
    expect(dbUser?.lastLoginAt).not.toBeNull();

    const meRes = await meRoute(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: sessionCookieHeader },
      }),
    );
    expect(meRes.status).toBe(200);

    const enquiriesRes = await enquiriesRoute(
      new NextRequest("http://localhost:3000/api/admin/enquiries", {
        headers: { cookie: sessionCookieHeader },
      }),
    );
    expect(enquiriesRes.status).toBe(200);

    const bookingsRes = await bookingsRoute(
      new NextRequest("http://localhost:3000/api/admin/bookings", {
        headers: { cookie: sessionCookieHeader },
      }),
    );
    expect(bookingsRes.status).toBe(200);
  });

  it("revokes existing sessions when sessionVersion increments and rejects inactive admins", async () => {
    await prisma.user.update({
      where: { id: adminId },
      data: { sessionVersion: { increment: 1 } },
    });

    const revokedMe = await meRoute(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: sessionCookieHeader },
      }),
    );
    expect(revokedMe.status).toBe(401);

    await prisma.user.update({
      where: { id: adminId },
      data: { isActive: false },
    });

    const inactiveLogin = await loginRoute(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: "AuthIntegration#2026" }),
      }),
    );
    expect(inactiveLogin.status).toBe(401);
  });

  it("clears the session cookie on POST /api/auth/logout", async () => {
    const logoutRes = await logoutRoute(
      new NextRequest("http://localhost:3000/api/auth/logout", { method: "POST" }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
