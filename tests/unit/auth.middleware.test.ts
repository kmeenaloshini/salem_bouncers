import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { config, middleware } from "@/middleware";
import { SESSION_COOKIE, signSession } from "@/server/auth/session";

const TEST_SECRET = "middleware-test-secret-at-least-32-chars!!";
const ADMIN_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("admin auth middleware", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("limits matcher to admin pages, /api/admin/*, and /api/auth/* while leaving public/internal/health routes untouched", () => {
    expect(config.matcher).toEqual([
      "/admin",
      "/admin/:path*",
      "/api/admin/:path*",
      "/api/auth/:path*",
    ]);
    expect(config.matcher).not.toContain("/api/:path*");
  });

  it("redirects unauthenticated /admin/dashboard and /admin requests to /admin/login", async () => {
    const dashRes = await middleware(new NextRequest("http://localhost:3000/admin/dashboard"));
    expect(dashRes.status).toBe(307);
    expect(dashRes.headers.get("location")).toBe("http://localhost:3000/admin/login");

    const bookingsRes = await middleware(
      new NextRequest("http://localhost:3000/admin/bookings?status=PENDING"),
    );
    expect(bookingsRes.status).toBe(307);
    expect(bookingsRes.headers.get("location")).toBe(
      "http://localhost:3000/admin/login?next=%2Fadmin%2Fbookings%3Fstatus%3DPENDING",
    );

    const rootRes = await middleware(new NextRequest("http://localhost:3000/admin"));
    expect(rootRes.status).toBe(307);
    expect(rootRes.headers.get("location")).toBe("http://localhost:3000/admin/login");
  });

  it("allows authenticated admins to access /admin/dashboard and redirects authenticated /admin/login safely", async () => {
    const token = await signSession({
      sub: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Salem Admin",
      role: "ADMIN",
      sessionVersion: 1,
    });

    const dashRes = await middleware(
      new NextRequest("http://localhost:3000/admin/dashboard", {
        headers: { cookie: `${SESSION_COOKIE}=${token}` },
      }),
    );
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers.get("location")).toBeNull();

    const loginRes = await middleware(
      new NextRequest("http://localhost:3000/admin/login?next=https://evil.com", {
        headers: { cookie: `${SESSION_COOKIE}=${token}` },
      }),
    );
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get("location")).toBe("http://localhost:3000/admin/dashboard");
  });

  it("protects /api/admin/* and /api/auth/me with 401/403 while allowing /api/auth/login and /api/auth/logout", async () => {
    const unauthApi = await middleware(new NextRequest("http://localhost:3000/api/admin/bookings"));
    expect(unauthApi.status).toBe(401);
    expect(await unauthApi.json()).toMatchObject({
      success: false,
      error: { code: "UNAUTHORIZED" },
    });

    const unauthMe = await middleware(new NextRequest("http://localhost:3000/api/auth/me"));
    expect(unauthMe.status).toBe(401);

    const nonAdminToken = await signSession({
      sub: ADMIN_ID,
      email: "staff@salembouncers.com",
      name: "Staff",
      role: "STAFF",
      sessionVersion: 1,
    });
    const forbiddenApi = await middleware(
      new NextRequest("http://localhost:3000/api/admin/bookings", {
        headers: { cookie: `${SESSION_COOKIE}=${nonAdminToken}` },
      }),
    );
    expect(forbiddenApi.status).toBe(403);

    const loginPass = await middleware(
      new NextRequest("http://localhost:3000/api/auth/login", { method: "POST" }),
    );
    expect(loginPass.status).toBe(200);

    const logoutPass = await middleware(
      new NextRequest("http://localhost:3000/api/auth/logout", { method: "POST" }),
    );
    expect(logoutPass.status).toBe(200);
  });
});
