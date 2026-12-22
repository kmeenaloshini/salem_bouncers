import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifySession: vi.fn(),
  userFindUnique: vi.fn(),
  categoryFindUnique: vi.fn(),
  galleryCreate: vi.fn(),
  galleryFindUnique: vi.fn(),
  galleryUpdate: vi.fn(),
  getEnv: vi.fn(),
}));

vi.mock("@/server/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/auth/session")>();
  return {
    ...actual,
    verifySession: mocks.verifySession,
  };
});

vi.mock("@/server/config/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/config/env")>();
  return {
    ...actual,
    getEnv: mocks.getEnv,
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
    },
    adminGalleryCategory: {
      findUnique: mocks.categoryFindUnique,
      findMany: vi.fn(),
    },
    gallery: {
      create: mocks.galleryCreate,
      findUnique: mocks.galleryFindUnique,
      update: mocks.galleryUpdate,
      findMany: vi.fn(),
      delete: vi.fn(),
    },
    deletedStaticGallery: {
      findMany: vi.fn(),
    },
  },
}));

import { GET as galleryListRoute, POST as galleryUploadRoute } from "@/app/api/admin/gallery/route";
import { PATCH as galleryPatchRoute } from "@/app/api/admin/gallery/[id]/route";
import { GET as galleryImageRoute } from "@/app/api/admin/gallery/[id]/image/route";
import { POST as categoryCreateRoute } from "@/app/api/admin/gallery/categories/route";

const ADMIN_ID = "550e8400-e29b-41d4-a716-446655440000";
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

function makeAdminRequest(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has("cookie")) {
    headers.set("cookie", "sb_admin_session=valid-token");
  }
  return new NextRequest(url, { ...init, headers } as ConstructorParameters<typeof NextRequest>[1]);
}

describe("Phase 1: Admin Gallery Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getEnv.mockReturnValue({ ALLOWED_ORIGINS: ["https://admin.salembouncers.com"] });
    mocks.verifySession.mockResolvedValue({
      sub: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      sessionVersion: 2,
    });
    mocks.userFindUnique.mockResolvedValue({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      sessionVersion: 2,
    });
    mocks.categoryFindUnique.mockResolvedValue({ id: 1, name: "Events" });
    mocks.galleryCreate.mockResolvedValue({
      id: 10,
      title: "Event",
      category: "Events",
      createdAt: new Date("2026-12-19T00:00:00.000Z"),
    });
    mocks.galleryFindUnique.mockResolvedValue({ id: 10 });
    mocks.galleryUpdate.mockResolvedValue({
      id: 10,
      title: "Updated",
      category: "Events",
      createdAt: new Date("2026-12-19T00:00:00.000Z"),
    });
  });

  it("rejects missing authentication, inactive admin, and revoked sessionVersion", async () => {
    const unauth = await galleryListRoute(new NextRequest("http://localhost/api/admin/gallery"));
    expect(unauth.status).toBe(401);

    mocks.userFindUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      isActive: false,
      sessionVersion: 2,
    });
    const inactiveRes = await galleryListRoute(makeAdminRequest("http://localhost/api/admin/gallery"));
    expect(inactiveRes.status).toBe(401);

    mocks.userFindUnique.mockResolvedValueOnce({
      id: ADMIN_ID,
      email: "admin@salembouncers.com",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      sessionVersion: 3, // token has sessionVersion 2
    });
    const revokedRes = await galleryListRoute(makeAdminRequest("http://localhost/api/admin/gallery"));
    expect(revokedRes.status).toBe(401);
  });

  it("rejects cross-origin gallery mutations with 403", async () => {
    const fd = new FormData();
    fd.append("category", "Events");
    fd.append("file", new File([PNG_BYTES], "ok.png", { type: "image/png" }));

    const crossOriginUpload = await galleryUploadRoute(
      makeAdminRequest("http://localhost/api/admin/gallery", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: fd,
      }),
    );
    expect(crossOriginUpload.status).toBe(403);
    expect(mocks.galleryCreate).not.toHaveBeenCalled();

    const crossOriginCategory = await categoryCreateRoute(
      makeAdminRequest("http://localhost/api/admin/gallery/categories", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example",
        },
        body: JSON.stringify({ name: "VIP" }),
      }),
    );
    expect(crossOriginCategory.status).toBe(403);
  });

  it("rejects SVG uploads and spoofed MIME types on POST and PATCH", async () => {
    const svgFd = new FormData();
    svgFd.append("category", "Events");
    svgFd.append("file", new File([SVG_BYTES], "xss.svg", { type: "image/svg+xml" }));

    const svgRes = await galleryUploadRoute(
      makeAdminRequest("http://localhost/api/admin/gallery", { method: "POST", body: svgFd }),
    );
    expect(svgRes.status).toBe(422);
    expect(mocks.galleryCreate).not.toHaveBeenCalled();

    const spoofFd = new FormData();
    spoofFd.append("category", "Events");
    spoofFd.append("file", new File([SVG_BYTES], "fake.png", { type: "image/png" }));

    const spoofRes = await galleryPatchRoute(
      makeAdminRequest("http://localhost/api/admin/gallery/10", { method: "PATCH", body: spoofFd }),
      { params: Promise.resolve({ id: "10" }) },
    );
    expect(spoofRes.status).toBe(422);
    expect(mocks.galleryUpdate).not.toHaveBeenCalled();
  });

  it("accepts valid JPEG, PNG, and WebP uploads with verified MIME types", async () => {
    const fd = new FormData();
    fd.append("category", "Events");
    fd.append("files", new File([JPEG_BYTES], "a.jpg", { type: "image/jpeg" }));
    fd.append("files", new File([PNG_BYTES], "b.png", { type: "image/png" }));
    fd.append("files", new File([WEBP_BYTES], "c.webp", { type: "image/webp" }));

    const res = await galleryUploadRoute(
      makeAdminRequest("http://localhost/api/admin/gallery", { method: "POST", body: fd }),
    );
    expect(res.status).toBe(201);
    expect(mocks.galleryCreate).toHaveBeenCalledTimes(3);
  });

  it("rejects oversized multipart uploads before parsing with 413", async () => {
    const res = await galleryUploadRoute(
      makeAdminRequest("http://localhost/api/admin/gallery", {
        method: "POST",
        headers: {
          "content-type": "multipart/form-data; boundary=----test",
          "content-length": String(30 * 1024 * 1024),
        },
        body: "small",
      }),
    );
    expect(res.status).toBe(413);
  });

  it("serves verified gallery images with security headers and blocks stored SVG/unverified bytes", async () => {
    mocks.galleryFindUnique.mockResolvedValueOnce({
      imageData: Buffer.from(PNG_BYTES),
      mimeType: "image/png",
    });

    const okRes = await galleryImageRoute(
      makeAdminRequest("http://localhost/api/admin/gallery/10/image"),
      { params: Promise.resolve({ id: "10" }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Content-Type")).toBe("image/png");
    expect(okRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(okRes.headers.get("Content-Security-Policy")).toBe("default-src 'none'");

    mocks.galleryFindUnique.mockResolvedValueOnce({
      imageData: Buffer.from(SVG_BYTES),
      mimeType: "image/svg+xml",
    });
    const blockedSvg = await galleryImageRoute(
      makeAdminRequest("http://localhost/api/admin/gallery/10/image"),
      { params: Promise.resolve({ id: "10" }) },
    );
    expect(blockedSvg.status).toBe(415);
  });
});
