import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, forbidden, unauthorized } from "@/server/lib/errors";
import {
  parseAdminServiceCreate,
  parseAdminServicePatch,
} from "@/server/modules/services/service.admin.schema";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  tx: {
    service: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
  prisma: {
    $transaction: vi.fn(),
    service: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/lib/request-guards", () => ({
  assertAllowedOrigin: mocks.assertAllowedOrigin,
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: mocks.prisma,
}));

import * as adminServicesRoute from "@/app/api/admin/services/route";
import * as adminServiceIdRoute from "@/app/api/admin/services/[id]/route";
import * as publicServicesRoute from "@/app/api/services/route";

const SAMPLE_ID = "550e8400-e29b-41d4-a716-446655440020";
const ADMIN_IDENTITY = {
  adminId: "550e8400-e29b-41d4-a716-446655440099",
  email: "admin@example.com",
  name: "Salem Admin",
  role: "ADMIN" as const,
};

function makeServiceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SAMPLE_ID,
    slug: "vip-escort",
    name: "VIP Escort",
    icon: "⭐",
    description: "Close protection for VIP guests.",
    isActive: true,
    sortOrder: 1,
    createdAt: new Date("2026-12-18T00:00:00Z"),
    updatedAt: new Date("2026-12-18T00:00:00Z"),
    _count: {
      staffLinks: 2,
      packageLinks: 1,
      bookingServices: 4,
    },
    ...overrides,
  };
}

describe("Admin Service CRUD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(ADMIN_IDENTITY);
    mocks.assertAllowedOrigin.mockImplementation(() => {});
    mocks.prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return arg(mocks.tx);
      return arg;
    });
  });

  it("rejects unauthenticated GET, POST, and PATCH requests with 401", async () => {
    mocks.requireAdmin.mockRejectedValue(unauthorized());

    const getRes = await adminServicesRoute.GET(new NextRequest("http://localhost:3000/api/admin/services"));
    const postRes = await adminServicesRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/services", { method: "POST", body: "{}" }),
    );
    const patchRes = await adminServiceIdRoute.PATCH(
      new NextRequest(`http://localhost:3000/api/admin/services/${SAMPLE_ID}`, {
        method: "PATCH",
        body: "{}",
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );

    expect(getRes.status).toBe(401);
    expect(postRes.status).toBe(401);
    expect(patchRes.status).toBe(401);
  });

  it("enforces origin validation on POST and PATCH mutations", async () => {
    mocks.assertAllowedOrigin.mockImplementation(() => {
      throw forbidden("Invalid origin");
    });

    const postRes = await adminServicesRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/services", { method: "POST", body: "{}" }),
    );
    const patchRes = await adminServiceIdRoute.PATCH(
      new NextRequest(`http://localhost:3000/api/admin/services/${SAMPLE_ID}`, {
        method: "PATCH",
        body: "{}",
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );

    expect(postRes.status).toBe(403);
    expect(patchRes.status).toBe(403);
  });

  it("validates create input and rejects slug changes on PATCH", () => {
    expect(() =>
      parseAdminServiceCreate({
        name: "VIP",
        slug: "Invalid Slug!",
        icon: "⭐",
        description: "Test",
      }),
    ).toThrowError(AppError);

    expect(() =>
      parseAdminServicePatch({
        name: "VIP Escort",
        slug: "new-slug",
        icon: "⭐",
        description: "Updated description",
        sortOrder: 1,
        isActive: true,
      }),
    ).toThrowError(AppError);
  });

  it("lists active and inactive services with counts and dependency counts", async () => {
    mocks.prisma.service.findMany.mockResolvedValue([
      makeServiceRow({ isActive: true }),
      makeServiceRow({
        id: "550e8400-e29b-41d4-a716-446655440021",
        slug: "retired-service",
        name: "Retired Service",
        isActive: false,
        _count: { staffLinks: 0, packageLinks: 0, bookingServices: 3 },
      }),
    ]);

    const res = await adminServicesRoute.GET(new NextRequest("http://localhost:3000/api/admin/services"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.counts).toEqual({ total: 2, active: 1, inactive: 1 });
    expect(body.data.items[0]).toMatchObject({
      slug: "vip-escort",
      staffCount: 2,
      packageCount: 1,
      bookingCount: 4,
    });
    expect(body.data.items[1].isActive).toBe(false);
  });

  it("creates a service and rejects duplicate slugs with 422 without leaking raw DB errors", async () => {
    mocks.tx.service.findUnique.mockResolvedValueOnce(null);
    mocks.tx.service.create.mockResolvedValueOnce(makeServiceRow());

    const createRes = await adminServicesRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "VIP Escort",
          slug: "vip-escort",
          icon: "⭐",
          description: "Close protection for VIP guests.",
          sortOrder: 1,
          isActive: true,
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    mocks.tx.service.findUnique.mockResolvedValueOnce({ id: SAMPLE_ID });
    const dupRes = await adminServicesRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "VIP Escort",
          slug: "vip-escort",
          icon: "⭐",
          description: "Duplicate slug attempt.",
        }),
      }),
    );
    const dupBody = await dupRes.json();
    expect(dupRes.status).toBe(422);
    expect(dupBody.error.fieldErrors.slug).toBe("A service with this slug already exists.");
  });

  it("edits a service and toggles deactivation/reactivation via PATCH", async () => {
    mocks.tx.service.findUnique.mockResolvedValue({ id: SAMPLE_ID });
    mocks.tx.service.update.mockResolvedValue(
      makeServiceRow({ name: "VIP Escort Pro", sortOrder: 2 }),
    );

    const editRes = await adminServiceIdRoute.PATCH(
      new NextRequest(`http://localhost:3000/api/admin/services/${SAMPLE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "VIP Escort Pro",
          icon: "⭐",
          description: "Close protection for VIP guests.",
          sortOrder: 2,
          isActive: true,
        }),
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    const editBody = await editRes.json();
    expect(editRes.status).toBe(200);
    expect(editBody.data.name).toBe("VIP Escort Pro");

    mocks.prisma.service.findUnique.mockResolvedValue({ id: SAMPLE_ID });
    mocks.prisma.service.update.mockResolvedValueOnce(makeServiceRow({ isActive: false }));
    const offRes = await adminServiceIdRoute.PATCH(
      new NextRequest(`http://localhost:3000/api/admin/services/${SAMPLE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    expect((await offRes.json()).data.isActive).toBe(false);

    mocks.prisma.service.update.mockResolvedValueOnce(makeServiceRow({ isActive: true }));
    const onRes = await adminServiceIdRoute.PATCH(
      new NextRequest(`http://localhost:3000/api/admin/services/${SAMPLE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    expect((await onRes.json()).data.isActive).toBe(true);
  });

  it("exposes no DELETE handler on admin services and no POST handler on public /api/services", () => {
    expect("DELETE" in adminServiceIdRoute).toBe(false);
    expect("POST" in publicServicesRoute).toBe(false);
    expect("GET" in publicServicesRoute).toBe(true);
  });
});
