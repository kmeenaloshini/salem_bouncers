import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { APPLICATION_CATEGORIES, EXPERIENCE_OPTIONS } from "@/data/mock";

const mocks = vi.hoisted(() => ({
  consumeRateLimit: vi.fn(),
  createApplication: vi.fn(),
  listApplications: vi.fn(),
  acceptApplication: vi.fn(),
  rejectApplication: vi.fn(),
  getEnv: vi.fn(),
  cookies: vi.fn(),
  verifySession: vi.fn(),
  userFindUnique: vi.fn(),
  findForTracking: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("@/server/config/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/config/env")>();
  return {
    ...actual,
    getEnv: mocks.getEnv,
  };
});

vi.mock("@/server/rate-limit/rate-limiter", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
}));

vi.mock("@/server/services/applicationService", () => ({
  createApplication: mocks.createApplication,
  listApplications: mocks.listApplications,
  acceptApplication: mocks.acceptApplication,
  rejectApplication: mocks.rejectApplication,
  getApplication: vi.fn(),
  getApplicationPhotos: vi.fn(),
}));

vi.mock("@/server/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/auth/session")>();
  return {
    ...actual,
    verifySession: mocks.verifySession,
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
    },
  },
}));

vi.mock("@/server/modules/bookings/booking.repository", () => ({
  bookingRepository: {
    findForTracking: mocks.findForTracking,
  },
}));

import { POST as applyRoute } from "@/app/api/applications/route";
import { POST as trackRoute } from "@/app/api/v1/bookings/track/route";
import { GET as adminAppsListRoute } from "@/app/api/admin/applications/route";
import { POST as adminAppAcceptRoute } from "@/app/api/admin/applications/[id]/accept/route";
import { POST as adminAppRejectRoute } from "@/app/api/admin/applications/[id]/reject/route";

const APP_ID = "550e8400-e29b-41d4-a716-446655440000";
const ADMIN_ID = "550e8400-e29b-41d4-a716-446655440001";

const VALID_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(1200).fill(1)]);

function makeValidApplyForm(overrideFile?: File): FormData {
  const fd = new FormData();
  fd.append("fullName", "Karthik R");
  fd.append("gender", "Male");
  fd.append("mobile", "9876543210");
  fd.append("email", "karthik@example.com");
  fd.append("age", "26");
  fd.append("address", "Salem, Tamil Nadu");
  fd.append("category", APPLICATION_CATEGORIES.Male[0].name);
  fd.append("experience", EXPERIENCE_OPTIONS[0].label);
  fd.append("height", "180");
  fd.append("weight", "78");
  fd.append("details", "Experienced officer");
  const photo = overrideFile ?? new File([VALID_PNG], "front.png", { type: "image/png" });
  fd.append("photoFront", photo);
  fd.append("photoRight", new File([VALID_PNG], "right.png", { type: "image/png" }));
  fd.append("photoLeft", new File([VALID_PNG], "left.png", { type: "image/png" }));
  fd.append("photoBack", new File([VALID_PNG], "back.png", { type: "image/png" }));
  return fd;
}

describe("Phase 2: Public API & Application Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getEnv.mockReturnValue({
      CLIENT_IP_HEADER: "x-forwarded-for",
      TRUSTED_PROXY_HOPS: 1,
      RATE_LIMIT_HASH_SECRET: "test-secret-key-at-least-32-chars-long",
      ALLOWED_ORIGINS: ["https://admin.salembouncers.com"],
    });
    mocks.consumeRateLimit.mockResolvedValue({ allowed: true, count: 1, limit: 10, retryAfterSeconds: 60 });
    mocks.createApplication.mockResolvedValue({ id: APP_ID, referenceNo: "SB-APP-1001" });
    mocks.listApplications.mockResolvedValue([]);
    mocks.acceptApplication.mockResolvedValue({ application: { id: APP_ID, status: "ACCEPTED" } });
    mocks.rejectApplication.mockResolvedValue({ application: { id: APP_ID, status: "REJECTED" } });
    mocks.findForTracking.mockResolvedValue(null);
  });

  it("enforces PostgreSQL-backed rate limiting on POST /api/applications even when IP is missing", async () => {
    const resOk = await applyRoute(
      new Request("http://localhost/api/applications", {
        method: "POST",
        body: makeValidApplyForm(),
      }),
    );
    expect(resOk.status).toBe(201);
    expect(mocks.consumeRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ key: expect.stringMatching(/^rl:apply:ip:/), limit: 10, windowSeconds: 900 }),
    );

    mocks.consumeRateLimit.mockResolvedValueOnce({
      allowed: false,
      count: 11,
      limit: 10,
      retryAfterSeconds: 120,
    });
    const resLimited = await applyRoute(
      new Request("http://localhost/api/applications", {
        method: "POST",
        body: makeValidApplyForm(),
      }),
    );
    expect(resLimited.status).toBe(429);
    expect(resLimited.headers.get("Retry-After")).toBe("120");
    expect(mocks.createApplication).toHaveBeenCalledTimes(1);
  });

  it("rejects oversized multipart uploads and spoofed MIME types on POST /api/applications", async () => {
    const oversized = await applyRoute(
      new Request("http://localhost/api/applications", {
        method: "POST",
        headers: {
          "content-type": "multipart/form-data; boundary=----test",
          "content-length": String(25 * 1024 * 1024),
        },
        body: "small",
      }),
    );
    expect(oversized.status).toBe(413);

    const fakeSvg = new File(
      [new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'.repeat(40))],
      "evil.png",
      { type: "image/png" },
    );
    const spoofed = await applyRoute(
      new Request("http://localhost/api/applications", {
        method: "POST",
        body: makeValidApplyForm(fakeSvg),
      }),
    );
    expect(spoofed.status).toBe(400);
    expect(mocks.createApplication).not.toHaveBeenCalled();
  });

  it("enforces IP & reference rate limiting on POST /api/v1/bookings/track even without client IP", async () => {
    const req = new NextRequest("http://localhost/api/v1/bookings/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ referenceNumber: "SB-BKG-001001", email: "user@example.com" }),
    });
    const notFoundRes = await trackRoute(req);
    expect(notFoundRes.status).toBe(404);
    expect(mocks.consumeRateLimit).toHaveBeenCalledTimes(2);
    expect(mocks.consumeRateLimit).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ key: expect.stringMatching(/^rl:bkg:trk:ip:/) }),
    );

    mocks.consumeRateLimit.mockResolvedValueOnce({
      allowed: false,
      count: 16,
      limit: 15,
      retryAfterSeconds: 300,
    });
    const limitedRes = await trackRoute(
      new NextRequest("http://localhost/api/v1/bookings/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ referenceNumber: "SB-BKG-001001", email: "user@example.com" }),
      }),
    );
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("Retry-After")).toBe("300");
  });

  it("enforces active admin + sessionVersion revocation and origin protection on admin application routes", async () => {
    mocks.cookies.mockResolvedValue({ get: () => undefined });
    const unauth = await adminAppsListRoute(new Request("http://localhost/api/admin/applications"));
    expect(unauth.status).toBe(401);

    mocks.cookies.mockResolvedValue({ get: () => ({ value: "valid-token" }) });
    mocks.verifySession.mockResolvedValue({
      sub: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      sessionVersion: 2,
    });
    mocks.userFindUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      isActive: false,
      sessionVersion: 2,
    });
    const inactive = await adminAppsListRoute(new Request("http://localhost/api/admin/applications"));
    expect(inactive.status).toBe(401);

    mocks.userFindUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      sessionVersion: 3, // revoked sessionVersion
    });
    const revoked = await adminAppsListRoute(new Request("http://localhost/api/admin/applications"));
    expect(revoked.status).toBe(401);

    // Cross-origin accept/reject rejected with 403
    const crossAccept = await adminAppAcceptRoute(
      new Request(`http://localhost/api/admin/applications/${APP_ID}/accept`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      { params: Promise.resolve({ id: APP_ID }) },
    );
    expect(crossAccept.status).toBe(403);

    const crossReject = await adminAppRejectRoute(
      new Request(`http://localhost/api/admin/applications/${APP_ID}/reject`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      { params: Promise.resolve({ id: APP_ID }) },
    );
    expect(crossReject.status).toBe(403);
  });
});
