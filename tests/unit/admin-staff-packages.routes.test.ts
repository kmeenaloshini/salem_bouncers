import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, forbidden } from "@/server/lib/errors";
import {
  detectImageMimeFromBytes,
  parseAdminStaffCreate,
  validateUploadedStaffPhoto,
} from "@/server/modules/staff/staff.admin.schema";
import { parseAdminPackageCreate } from "@/server/modules/packages/package.admin.schema";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  listStaff: vi.fn(),
  createStaff: vi.fn(),
  updateStaff: vi.fn(),
  uploadStaffPhoto: vi.fn(),
  listPackages: vi.fn(),
  createPackage: vi.fn(),
  updatePackage: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/lib/request-guards", () => ({
  assertAllowedOrigin: mocks.assertAllowedOrigin,
}));

vi.mock("@/server/modules/staff/staff.admin.service", () => ({
  staffAdminService: {
    listStaff: mocks.listStaff,
    createStaff: mocks.createStaff,
    updateStaff: mocks.updateStaff,
    uploadStaffPhoto: mocks.uploadStaffPhoto,
  },
}));

vi.mock("@/server/modules/packages/package.admin.service", () => ({
  packageAdminService: {
    listPackages: mocks.listPackages,
    createPackage: mocks.createPackage,
    updatePackage: mocks.updatePackage,
  },
}));

import { GET as staffListRoute, POST as staffCreateRoute } from "@/app/api/admin/staff/route";
import { PATCH as staffUpdateRoute } from "@/app/api/admin/staff/[id]/route";
import { POST as staffPhotoRoute } from "@/app/api/admin/staff/[id]/photo/route";
import { GET as pkgListRoute, POST as pkgCreateRoute } from "@/app/api/admin/packages/route";
import { PATCH as pkgUpdateRoute } from "@/app/api/admin/packages/[id]/route";

const SAMPLE_ID = "550e8400-e29b-41d4-a716-446655440000";
const SVC_ID = "550e8400-e29b-41d4-a716-446655440001";

describe("Stage 2 schemas & photo validation", () => {
  it("validates staff creation payload including private salary and commission override", () => {
    const parsed = parseAdminStaffCreate({
      displayName: "  Vikram   S  ",
      serviceCategory: "VIP Protection",
      gender: "Male",
      heightCm: 184,
      weightKg: 86,
      experienceYears: 6,
      specialization: "Close Protection",
      languages: "Tamil, English",
      location: "Salem",
      description: "Experienced VIP officer",
      consultancyPriceInr: 4500,
      internalSalaryInr: 25000,
      commissionPercentOverride: 12.5,
      serviceIds: [SVC_ID],
    });
    expect(parsed.displayName).toBe("Vikram S");
    expect(parsed.internalSalaryInr).toBe(25000);
    expect(parsed.commissionPercentOverride).toBe(12.5);
    expect(parsed.serviceIds).toEqual([SVC_ID]);
  });

  it("validates PNG/JPEG/WebP magic bytes and rejects spoofed image files", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageMimeFromBytes(pngBytes)).toBe("image/png");

    const validFile = new File([pngBytes], "avatar.png", { type: "image/png" });
    const validated = await validateUploadedStaffPhoto(validFile);
    expect(validated.mimeType).toBe("image/png");
    expect(validated.sizeBytes).toBe(12);

    const fakeFile = new File([new Uint8Array(20)], "evil.png", { type: "image/png" });
    await expect(validateUploadedStaffPhoto(fakeFile)).rejects.toThrowError(AppError);
  });

  it("requires at least one service and valid code when creating a package", () => {
    expect(() =>
      parseAdminPackageCreate({
        name: "Gold",
        code: "gold-1",
        description: "Test package",
        priceInr: 15000,
        includedStaffCount: 4,
        durationLabel: "6 hours",
        serviceIds: [],
      }),
    ).toThrowError(AppError);

    const pkg = parseAdminPackageCreate({
      name: "Gold Event",
      code: "gold-1",
      description: "4 trained bouncers",
      priceInr: 15000,
      includedStaffCount: 4,
      durationLabel: "6 hours",
      isActive: false,
      serviceIds: [SVC_ID],
      staffIds: [SAMPLE_ID],
    });
    expect(pkg.code).toBe("GOLD-1");
    expect(pkg.staffIds).toEqual([SAMPLE_ID]);
  });
});

describe("Stage 2 admin staff & package routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1" });
    mocks.assertAllowedOrigin.mockReturnValue(undefined);
    mocks.listStaff.mockResolvedValue({ items: [], services: [], counts: { total: 0, active: 0, consultancyAvailable: 0 } });
    mocks.createStaff.mockResolvedValue({ id: SAMPLE_ID, displayName: "Vikram" });
    mocks.updateStaff.mockResolvedValue({ id: SAMPLE_ID, isActive: false });
    mocks.listPackages.mockResolvedValue({ items: [], services: [], staffOptions: [], counts: { total: 0, active: 0 } });
    mocks.createPackage.mockResolvedValue({ id: SAMPLE_ID, code: "GOLD" });
    mocks.updatePackage.mockResolvedValue({ id: SAMPLE_ID, isActive: false });
  });

  it("enforces fail-closed real requireAdmin guard on all Stage 2 endpoints", async () => {
    const actualGuard = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
      "@/server/auth/admin-guard",
    );
    mocks.requireAdmin.mockImplementation(actualGuard.requireAdmin);

    expect((await staffListRoute(new NextRequest("http://localhost/api/admin/staff"))).status).toBe(401);
    expect(
      (
        await staffCreateRoute(
          new NextRequest("http://localhost/api/admin/staff", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await staffUpdateRoute(
          new NextRequest(`http://localhost/api/admin/staff/${SAMPLE_ID}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await staffPhotoRoute(
          new NextRequest(`http://localhost/api/admin/staff/${SAMPLE_ID}/photo`, { method: "POST" }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect((await pkgListRoute(new NextRequest("http://localhost/api/admin/packages"))).status).toBe(401);
    expect(
      (
        await pkgCreateRoute(
          new NextRequest("http://localhost/api/admin/packages", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await pkgUpdateRoute(
          new NextRequest(`http://localhost/api/admin/packages/${SAMPLE_ID}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
  });

  it("rejects disallowed origin with 403 on mutations and succeeds when authorized", async () => {
    mocks.assertAllowedOrigin.mockImplementationOnce(() => {
      throw forbidden();
    });
    const forbiddenRes = await pkgCreateRoute(
      new NextRequest("http://localhost/api/admin/packages", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({}),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    const staffRes = await staffListRoute(new NextRequest("http://localhost/api/admin/staff"));
    expect(staffRes.status).toBe(200);

    const pkgToggle = await pkgUpdateRoute(
      new NextRequest(`http://localhost/api/admin/packages/${SAMPLE_ID}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    expect(pkgToggle.status).toBe(200);
  });
});
