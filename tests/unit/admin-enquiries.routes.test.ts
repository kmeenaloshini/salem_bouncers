import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ENQUIRY_STATUSES } from "@/lib/enquiry-constants";
import { resetEnvCache } from "@/server/config/env";
import { unauthorized } from "@/server/lib/errors";
import {
  parseAdminEnquiryId,
  parseAdminEnquiryListQuery,
  parseAdminEnquiryStatusUpdate,
} from "@/server/modules/enquiries/enquiry.admin.schema";

const guard = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
}));

const repo = vi.hoisted(() => ({
  listForAdmin: vi.fn(),
  findByIdForAdmin: vi.fn(),
  updateStatusForAdmin: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => guard);
vi.mock("@/server/modules/enquiries/enquiry.repository", () => ({
  enquiryRepository: repo,
}));

import { GET as listRoute } from "@/app/api/admin/enquiries/route";
import { GET as detailRoute, PATCH as updateRoute } from "@/app/api/admin/enquiries/[id]/route";
import { enquiryAdminService } from "@/server/modules/enquiries/enquiry.admin.service";

const serviceLog = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() };

const VALID_ID = "8f14e45f-ceea-467f-a8f7-123456789abc";
const sampleRow = {
  id: VALID_ID,
  referenceNumber: "SB-ENQ-001001",
  fullName: "Arun Kumar",
  countryIso: "IN",
  countryCallingCode: "+91",
  mobileNumber: "9876543210",
  normalizedPhone: "+919876543210",
  email: "arun@example.com",
  message: "Need 6 bouncers.",
  consentGiven: true,
  consentGivenAt: new Date("2026-12-11T10:00:00Z"),
  consentVersion: "2026-12-v1",
  status: "NEW" as const,
  submittedAt: new Date("2026-12-11T10:00:00Z"),
  statusUpdatedAt: new Date("2026-12-11T10:00:00Z"),
  notificationStatus: "SENT",
};

beforeEach(() => {
  vi.clearAllMocks();
  guard.requireAdmin.mockResolvedValue({ adminId: "admin-1" });
});

afterEach(() => {
  delete process.env.ALLOWED_ORIGINS;
  resetEnvCache();
});

describe("fail-closed admin guard", () => {
  it("real requireAdmin rejects unauthenticated requests with 401", async () => {
    const actual = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
      "@/server/auth/admin-guard",
    );
    guard.requireAdmin.mockImplementationOnce(actual.requireAdmin);

    const res = await listRoute(new NextRequest("http://localhost/api/admin/enquiries"));
    expect(res.status).toBe(401);
    expect(repo.listForAdmin).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated detail and status update requests with 401", async () => {
    guard.requireAdmin.mockRejectedValue(unauthorized());

    const detailRes = await detailRoute(new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`), {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(detailRes.status).toBe(401);

    const patchRes = await updateRoute(
      new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(patchRes.status).toBe(401);
    expect(repo.updateStatusForAdmin).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/enquiries", () => {
  it("lists enquiries with search, status filter, and pagination", async () => {
    repo.listForAdmin.mockResolvedValueOnce({
      items: [sampleRow],
      filteredTotal: 1,
      totalCount: 10,
      pendingCount: 3,
    });

    const res = await listRoute(
      new NextRequest("http://localhost/api/admin/enquiries?q=Arun&status=NEW&page=1&pageSize=10"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.items).toHaveLength(1);
    expect(body.data.counts).toEqual({ total: 10, pending: 3 });
    expect(repo.listForAdmin).toHaveBeenCalledWith({
      q: "Arun",
      status: "NEW",
      page: 1,
      pageSize: 10,
    });
  });

  it("maps database unavailability to 503", async () => {
    repo.listForAdmin.mockRejectedValueOnce(
      Object.assign(new Error("db down"), { name: "PrismaClientInitializationError" }),
    );
    const res = await listRoute(new NextRequest("http://localhost/api/admin/enquiries"));
    expect(res.status).toBe(503);
  });
});

describe("GET & PATCH /api/admin/enquiries/[id]", () => {
  it("returns enquiry details and 404/422 for missing or invalid IDs", async () => {
    repo.findByIdForAdmin.mockResolvedValueOnce(sampleRow).mockResolvedValueOnce(null);

    const okRes = await detailRoute(new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`), {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.data.message).toBe("Need 6 bouncers.");

    const missingRes = await detailRoute(new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`), {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(missingRes.status).toBe(404);

    const badIdRes = await detailRoute(new NextRequest("http://localhost/api/admin/enquiries/bad"), {
      params: Promise.resolve({ id: "bad" }),
    });
    expect(badIdRes.status).toBe(422);
  });

  it("validates status updates, enforces origin, and updates status", async () => {
    repo.updateStatusForAdmin.mockResolvedValueOnce({ ...sampleRow, status: "RESOLVED" });

    const okRes = await updateRoute(
      new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "RESOLVED" }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.data.status).toBe("RESOLVED");

    const invalidRes = await updateRoute(
      new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "INVALID_STATUS" }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(invalidRes.status).toBe(422);

    process.env.ALLOWED_ORIGINS = "https://admin.example.com";
    resetEnvCache();
    const forbiddenRes = await updateRoute(
      new NextRequest(`http://localhost/api/admin/enquiries/${VALID_ID}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", origin: "https://evil.example.com" },
        body: JSON.stringify({ status: "RESOLVED" }),
      }),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(forbiddenRes.status).toBe(403);
  });
});

describe("parseAdminEnquiryListQuery", () => {
  it("applies defaults and treats ALL or blank status as undefined", () => {
    expect(parseAdminEnquiryListQuery(new URLSearchParams())).toEqual({
      q: undefined,
      status: undefined,
      page: 1,
      pageSize: 20,
    });

    expect(
      parseAdminEnquiryListQuery(new URLSearchParams({ q: "  Arun ", status: "ALL", page: "2", pageSize: "10" })),
    ).toEqual({
      q: "Arun",
      status: undefined,
      page: 2,
      pageSize: 10,
    });
  });

  it("accepts valid EnquiryStatus values and rejects invalid ones", () => {
    expect(parseAdminEnquiryListQuery(new URLSearchParams({ status: "in_progress" })).status).toBe("IN_PROGRESS");
    expect(() => parseAdminEnquiryListQuery(new URLSearchParams({ status: "BOGUS" }))).toThrowError(
      expect.objectContaining({ status: 422 }),
    );
    expect(() => parseAdminEnquiryListQuery(new URLSearchParams({ page: "0" }))).toThrowError(
      expect.objectContaining({ status: 422 }),
    );
  });
});

describe("parseAdminEnquiryId", () => {
  it("accepts UUIDs and rejects malformed IDs", () => {
    const id = "8f14e45f-ceea-467f-a8f7-123456789abc";
    expect(parseAdminEnquiryId(id)).toBe(id);
    expect(() => parseAdminEnquiryId("not-a-uuid")).toThrowError(expect.objectContaining({ status: 422 }));
  });
});

describe("parseAdminEnquiryStatusUpdate", () => {
  it("accepts every existing Prisma EnquiryStatus value", () => {
    for (const status of ENQUIRY_STATUSES) {
      expect(parseAdminEnquiryStatusUpdate({ status })).toEqual({ status });
    }
  });

  it("rejects invalid statuses and unexpected fields", () => {
    expect(() => parseAdminEnquiryStatusUpdate({ status: "APPROVED" })).toThrowError(
      expect.objectContaining({ status: 422 }),
    );
    expect(() => parseAdminEnquiryStatusUpdate({ status: "NEW", extra: "nope" })).toThrowError(
      expect.objectContaining({ status: 422 }),
    );
  });
});

describe("enquiryAdminService", () => {
  it("lists enquiries with pagination and handles empty results", async () => {
    repo.listForAdmin.mockResolvedValueOnce({
      items: [],
      filteredTotal: 0,
      totalCount: 5,
      pendingCount: 2,
    });

    const result = await enquiryAdminService.listEnquiries({ q: "nobody", page: 1, pageSize: 20 }, serviceLog);

    expect(result).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
      counts: { total: 5, pending: 2 },
    });
  });

  it("returns enquiry details and throws 404 when missing", async () => {
    repo.findByIdForAdmin.mockResolvedValueOnce(sampleRow).mockResolvedValueOnce(null);

    const detail = await enquiryAdminService.getEnquiry(sampleRow.id, serviceLog);
    expect(detail.referenceNumber).toBe("SB-ENQ-001001");
    expect(detail.message).toBe("Need 6 bouncers.");

    await expect(enquiryAdminService.getEnquiry(sampleRow.id, serviceLog)).rejects.toMatchObject({ status: 404 });
  });

  it("updates status and never logs customer PII", async () => {
    repo.updateStatusForAdmin.mockResolvedValueOnce({ ...sampleRow, status: "CONTACTED" });

    const updated = await enquiryAdminService.updateEnquiryStatus(
      sampleRow.id,
      "CONTACTED",
      { adminId: "admin-1" },
      serviceLog,
    );

    expect(updated.status).toBe("CONTACTED");
    const logged = JSON.stringify(serviceLog.info.mock.calls);
    expect(logged).not.toContain("Arun Kumar");
    expect(logged).not.toContain("9876543210");
    expect(logged).not.toContain("arun@example.com");
  });
});
