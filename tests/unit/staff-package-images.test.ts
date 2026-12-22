import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPackageInitial } from "@/components/shared/PackageAvatar";
import { filterEligiblePackageStaff } from "@/portals/admin/components/staff/PackagesManager";

vi.mock("server-only", () => ({}));
import { AppError } from "@/server/lib/errors";
import { resolveStaffPhotoUrls } from "@/server/modules/staff/staff.repository";
import {
  deletePackagePhoto,
  getPackagePhotoUrl,
  readPackagePhoto,
  savePackagePhoto,
} from "@/server/storage/packagePhotoStorage";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  listStaff: vi.fn(),
  createStaff: vi.fn(),
  updateStaff: vi.fn(),
  uploadStaffPhoto: vi.fn(),
  deleteSecondaryPhoto: vi.fn(),
  getPackageById: vi.fn(),
  findPackageUnique: vi.fn(),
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
    deleteSecondaryPhoto: mocks.deleteSecondaryPhoto,
  },
}));

vi.mock("@/server/modules/packages/package.admin.service", () => ({
  packageAdminService: {
    getPackageById: mocks.getPackageById,
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    servicePackage: {
      findUnique: mocks.findPackageUnique,
    },
  },
}));

import { POST as staffCreateRoute } from "@/app/api/admin/staff/route";
import {
  DELETE as staffPhotoDeleteRoute,
  POST as staffPhotoPostRoute,
} from "@/app/api/admin/staff/[id]/photo/route";
import {
  DELETE as pkgPhotoDeleteRoute,
  POST as pkgPhotoPostRoute,
} from "@/app/api/admin/packages/[id]/photo/route";
import { GET as pkgPhotoGetRoute } from "@/app/api/v1/package-photos/[id]/route";

const STAFF_ID = "550e8400-e29b-41d4-a716-446655440000";
const PHOTO_1_ID = "550e8400-e29b-41d4-a716-446655440011";
const PHOTO_2_ID = "550e8400-e29b-41d4-a716-446655440022";
const PKG_ID = "550e8400-e29b-41d4-a716-446655440033";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

const VALID_STAFF_PAYLOAD = {
  displayName: "Arjun K",
  serviceCategory: "Event Security",
  gender: "Male",
  heightCm: 182,
  weightKg: 82,
  experienceYears: 5,
  specialization: "VIP Escort",
  languages: "Tamil, English",
  location: "Salem",
  serviceIds: [],
};

describe("Staff two-slot images & optional package images", () => {
  let tempUploadDir: string;
  const prevUploadDir = process.env.UPLOAD_DIR;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1", email: "a@b.com", role: "ADMIN" });
    mocks.assertAllowedOrigin.mockReturnValue(undefined);
    tempUploadDir = mkdtempSync(path.join(os.tmpdir(), "sb-pkg-img-"));
    process.env.UPLOAD_DIR = tempUploadDir;
  });

  afterEach(() => {
    if (prevUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = prevUploadDir;
    }
    rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it("creates staff with both required image 1 and optional image 2", async () => {
    mocks.createStaff.mockResolvedValue({ id: STAFF_ID, photoUrl: `/api/v1/staff-photos/${PHOTO_1_ID}`, secondaryPhotoUrl: `/api/v1/staff-photos/${PHOTO_2_ID}` });

    const fd = new FormData();
    fd.append("payload", JSON.stringify(VALID_STAFF_PAYLOAD));
    fd.append("photo1", new File([PNG_BYTES], "p1.png", { type: "image/png" }));
    fd.append("photo2", new File([JPEG_BYTES], "p2.jpg", { type: "image/jpeg" }));

    const req = new NextRequest("http://localhost/api/admin/staff", { method: "POST", body: fd });
    const res = await staffCreateRoute(req);
    expect(res.status).toBe(201);
    expect(mocks.createStaff).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: "Arjun K" }),
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        primary: expect.objectContaining({ mimeType: "image/png" }),
        secondary: expect.objectContaining({ mimeType: "image/jpeg" }),
      }),
    );
  });

  it("creates staff with only the required first image", async () => {
    mocks.createStaff.mockResolvedValue({ id: STAFF_ID, photoUrl: `/api/v1/staff-photos/${PHOTO_1_ID}`, secondaryPhotoUrl: null });

    const fd = new FormData();
    fd.append("payload", JSON.stringify(VALID_STAFF_PAYLOAD));
    fd.append("photo1", new File([PNG_BYTES], "p1.png", { type: "image/png" }));

    const req = new NextRequest("http://localhost/api/admin/staff", { method: "POST", body: fd });
    const res = await staffCreateRoute(req);
    expect(res.status).toBe(201);
    expect(mocks.createStaff).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        primary: expect.objectContaining({ mimeType: "image/png" }),
        secondary: null,
      }),
    );
  });

  it("rejects multipart staff creation without the required first image", async () => {
    const fd = new FormData();
    fd.append("payload", JSON.stringify(VALID_STAFF_PAYLOAD));
    fd.append("photo2", new File([JPEG_BYTES], "p2.jpg", { type: "image/jpeg" }));

    const req = new NextRequest("http://localhost/api/admin/staff", { method: "POST", body: fd });
    const res = await staffCreateRoute(req);
    expect(res.status).toBe(422);
    expect(mocks.createStaff).not.toHaveBeenCalled();
  });

  it("resolves primary and secondary staff photo URLs independently without overwriting", () => {
    const resolved = resolveStaffPhotoUrls(`/api/v1/staff-photos/${PHOTO_1_ID}`, [
      { id: PHOTO_1_ID },
      { id: PHOTO_2_ID },
    ]);
    expect(resolved).toEqual({
      photoUrl: `/api/v1/staff-photos/${PHOTO_1_ID}`,
      secondaryPhotoUrl: `/api/v1/staff-photos/${PHOTO_2_ID}`,
    });

    const single = resolveStaffPhotoUrls(`/api/v1/staff-photos/${PHOTO_1_ID}`, [{ id: PHOTO_1_ID }]);
    expect(single).toEqual({
      photoUrl: `/api/v1/staff-photos/${PHOTO_1_ID}`,
      secondaryPhotoUrl: null,
    });
  });

  it("routes slot=1 and slot=2 photo replacements independently and blocks deleting slot=1", async () => {
    mocks.uploadStaffPhoto.mockResolvedValue({ id: STAFF_ID });
    mocks.deleteSecondaryPhoto.mockResolvedValue({ id: STAFF_ID, secondaryPhotoUrl: null });

    const fd1 = new FormData();
    fd1.append("slot", "1");
    fd1.append("photo", new File([PNG_BYTES], "p1.png", { type: "image/png" }));
    const res1 = await staffPhotoPostRoute(
      new NextRequest(`http://localhost/api/admin/staff/${STAFF_ID}/photo`, { method: "POST", body: fd1 }),
      { params: Promise.resolve({ id: STAFF_ID }) },
    );
    expect(res1.status).toBe(200);
    expect(mocks.uploadStaffPhoto).toHaveBeenLastCalledWith(
      STAFF_ID,
      expect.objectContaining({ mimeType: "image/png" }),
      expect.anything(),
      expect.anything(),
      1,
    );

    const fd2 = new FormData();
    fd2.append("slot", "2");
    fd2.append("photo", new File([JPEG_BYTES], "p2.jpg", { type: "image/jpeg" }));
    const res2 = await staffPhotoPostRoute(
      new NextRequest(`http://localhost/api/admin/staff/${STAFF_ID}/photo`, { method: "POST", body: fd2 }),
      { params: Promise.resolve({ id: STAFF_ID }) },
    );
    expect(res2.status).toBe(200);
    expect(mocks.uploadStaffPhoto).toHaveBeenLastCalledWith(
      STAFF_ID,
      expect.objectContaining({ mimeType: "image/jpeg" }),
      expect.anything(),
      expect.anything(),
      2,
    );

    const del1 = await staffPhotoDeleteRoute(
      new NextRequest(`http://localhost/api/admin/staff/${STAFF_ID}/photo?slot=1`, { method: "DELETE" }),
      { params: Promise.resolve({ id: STAFF_ID }) },
    );
    expect(del1.status).toBe(422);

    const del2 = await staffPhotoDeleteRoute(
      new NextRequest(`http://localhost/api/admin/staff/${STAFF_ID}/photo?slot=2`, { method: "DELETE" }),
      { params: Promise.resolve({ id: STAFF_ID }) },
    );
    expect(del2.status).toBe(200);
    expect(mocks.deleteSecondaryPhoto).toHaveBeenCalledWith(STAFF_ID, expect.anything(), expect.anything());
  });

  it("uploads, serves, and deletes optional package images on disk", async () => {
    mocks.findPackageUnique.mockResolvedValue({ id: PKG_ID });
    mocks.getPackageById.mockResolvedValue({ id: PKG_ID, name: "Gold", imageUrl: null });

    expect(await getPackagePhotoUrl(PKG_ID)).toBeNull();

    const fd = new FormData();
    fd.append("photo", new File([PNG_BYTES], "gold.png", { type: "image/png" }));
    const uploadRes = await pkgPhotoPostRoute(
      new NextRequest(`http://localhost/api/admin/packages/${PKG_ID}/photo`, { method: "POST", body: fd }),
      { params: Promise.resolve({ id: PKG_ID }) },
    );
    expect(uploadRes.status).toBe(200);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.data.imageUrl).toContain(`/api/v1/package-photos/${PKG_ID}`);

    const served = await pkgPhotoGetRoute(
      new NextRequest(`http://localhost/api/v1/package-photos/${PKG_ID}`),
      { params: Promise.resolve({ id: PKG_ID }) },
    );
    expect(served.status).toBe(200);
    expect(served.headers.get("Content-Type")).toBe("image/png");

    const delRes = await pkgPhotoDeleteRoute(
      new NextRequest(`http://localhost/api/admin/packages/${PKG_ID}/photo`, { method: "DELETE" }),
      { params: Promise.resolve({ id: PKG_ID }) },
    );
    expect(delRes.status).toBe(200);
    expect(await readPackagePhoto(PKG_ID)).toBeNull();

    // Direct storage helpers also work cleanly
    const savedUrl = await savePackagePhoto(PKG_ID, { mimeType: "image/jpeg", data: Buffer.from(JPEG_BYTES) });
    expect(savedUrl).toContain(`/api/v1/package-photos/${PKG_ID}`);
    await deletePackagePhoto(PKG_ID);
    expect(await getPackagePhotoUrl(PKG_ID)).toBeNull();
  });

  it("rejects JSON staff creation so Image 1 cannot be bypassed", async () => {
    const req = new NextRequest("http://localhost/api/admin/staff", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(VALID_STAFF_PAYLOAD),
    });
    const res = await staffCreateRoute(req);
    expect(res.status).toBe(415);
    expect(mocks.createStaff).not.toHaveBeenCalled();
  });

  it("rejects oversized multipart upload via Content-Length before buffering", async () => {
    const req = new NextRequest("http://localhost/api/admin/staff", {
      method: "POST",
      headers: {
        "content-type": "multipart/form-data; boundary=----test",
        "content-length": String(10 * 1024 * 1024),
      },
      body: "small",
    });
    const res = await staffCreateRoute(req);
    expect(res.status).toBe(413);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects oversized multipart upload with lying or missing Content-Length via streaming cap", async () => {
    const oversizedChunk = new Uint8Array(2 * 1024 * 1024 + 128 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(oversizedChunk);
        controller.close();
      },
    });
    const req = new NextRequest("http://localhost/api/admin/staff/" + STAFF_ID + "/photo", {
      method: "POST",
      headers: {
        "content-type": "multipart/form-data; boundary=----test",
        "content-length": "100",
      },
      body: stream,
      duplex: "half",
    } as ConstructorParameters<typeof NextRequest>[1]);
    const res = await staffPhotoPostRoute(req, { params: Promise.resolve({ id: STAFF_ID }) });
    expect(res.status).toBe(413);
    expect(mocks.uploadStaffPhoto).not.toHaveBeenCalled();
  });

  it("extracts package avatar initials safely including empty or whitespace names", () => {
    expect(getPackageInitial("Basic")).toBe("B");
    expect(getPackageInitial("Silver")).toBe("S");
    expect(getPackageInitial("  gold  ")).toBe("G");
    expect(getPackageInitial("")).toBe("P");
    expect(getPackageInitial("   ")).toBe("P");
    expect(getPackageInitial(null)).toBe("P");
  });

  it("filters package staff options using OR matching and handles 100+ records and empty services", () => {
    const staffPool = [
      { id: "a", displayName: "Bouncer A", code: "SB-A", serviceIds: ["vip"] },
      { id: "b", displayName: "Bouncer B", code: "SB-B", serviceIds: ["girls"] },
      { id: "c", displayName: "Bouncer C", code: "SB-C", serviceIds: ["vip", "wedding"] },
      { id: "d", displayName: "Bouncer D", code: "SB-D", serviceIds: ["wedding"] },
      { id: "e", displayName: "Bouncer E", code: "SB-E", serviceIds: ["girls", "pso"] },
      ...Array.from({ length: 120 }, (_, i) => ({
        id: `extra-${i}`,
        displayName: `Guard ${i}`,
        code: `SB-${i}`,
        serviceIds: i % 3 === 0 ? ["vip"] : ["corporate"],
      })),
    ];

    expect(filterEligiblePackageStaff(staffPool, [])).toEqual([]);

    const vipOnly = filterEligiblePackageStaff(staffPool, ["vip"]);
    expect(vipOnly.map((s) => s.id)).toContain("a");
    expect(vipOnly.map((s) => s.id)).toContain("c");
    expect(vipOnly.map((s) => s.id)).not.toContain("b");
    expect(vipOnly.map((s) => s.id)).not.toContain("d");

    const vipOrGirls = filterEligiblePackageStaff(staffPool, ["vip", "girls"]);
    const ids = vipOrGirls.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["a", "b", "c", "e"]));
    expect(ids).not.toContain("d");

    expect(filterEligiblePackageStaff(staffPool, ["nonexistent"])).toEqual([]);
  });
});
