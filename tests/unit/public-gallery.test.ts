import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  categoryFindMany: vi.fn(),
  categoryFindFirst: vi.fn(),
  deletedStaticFindMany: vi.fn(),
  galleryFindMany: vi.fn(),
  galleryFindUnique: vi.fn(),
  verifySession: vi.fn(),
  userFindUnique: vi.fn(),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    adminGalleryCategory: {
      findMany: mocks.categoryFindMany,
      findFirst: mocks.categoryFindFirst,
    },
    deletedStaticGallery: {
      findMany: mocks.deletedStaticFindMany,
    },
    gallery: {
      findMany: mocks.galleryFindMany,
      findUnique: mocks.galleryFindUnique,
    },
    user: {
      findUnique: mocks.userFindUnique,
    },
  },
}));

vi.mock("@/server/auth/session", async () => {
  const actual = await vi.importActual<typeof import("@/server/auth/session")>("@/server/auth/session");
  return {
    ...actual,
    verifySession: mocks.verifySession,
  };
});

import { GET as publicGalleryList } from "@/app/api/v1/gallery/route";
import { GET as publicGalleryImage } from "@/app/api/v1/gallery/[id]/image/route";
import { GET as adminGalleryList } from "@/app/api/admin/gallery/route";
import { GET as adminGalleryImage } from "@/app/api/admin/gallery/[id]/image/route";

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

describe("Public Customer Gallery (/api/v1/gallery)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deletedStaticFindMany.mockResolvedValue([{ imageId: "static-1" }]);
  });

  it("returns only visible categories and images with public image URLs", async () => {
    mocks.categoryFindMany.mockResolvedValueOnce([{ id: 1, name: "Events" }]);
    mocks.galleryFindMany.mockResolvedValueOnce([
      {
        id: 42,
        title: "VIP Gala",
        category: "Events",
        createdAt: new Date("2026-12-19T10:00:00.000Z"),
      },
    ]);

    const res = await publicGalleryList(new NextRequest("http://localhost/api/v1/gallery"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(mocks.categoryFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isVisible: true } }),
    );
    expect(mocks.galleryFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { category: { in: ["Events"] } } }),
    );
    expect(body.categories).toEqual([{ id: 1, name: "Events" }]);
    expect(body.images).toEqual([
      {
        id: 42,
        title: "VIP Gala",
        category: "Events",
        createdAt: "2026-12-19T10:00:00.000Z",
        url: "/api/v1/gallery/42/image",
        date: "2026-12-19T10:00:00.000Z",
      },
    ]);
    expect(body.deletedStaticIds).toEqual(["static-1"]);
  });

  it("excludes hidden categories and returns empty images when no categories are visible", async () => {
    mocks.categoryFindMany.mockResolvedValueOnce([]);

    const res = await publicGalleryList(new NextRequest("http://localhost/api/v1/gallery"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.categories).toEqual([]);
    expect(body.images).toEqual([]);
    expect(mocks.galleryFindMany).not.toHaveBeenCalled();
  });

  it("serves verified image bytes and security headers for visible entries", async () => {
    mocks.galleryFindUnique.mockResolvedValueOnce({
      category: "Events",
      imageData: PNG_BYTES,
    });
    mocks.categoryFindFirst.mockResolvedValueOnce({ id: 1 });

    const res = await publicGalleryImage(
      new NextRequest("http://localhost/api/v1/gallery/42/image"),
      { params: Promise.resolve({ id: "42" }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'");
    expect(mocks.categoryFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { name: "Events", isVisible: true } }),
    );
  });

  it("rejects hidden or unpublished image IDs with 404", async () => {
    mocks.galleryFindUnique.mockResolvedValueOnce({
      category: "HiddenCategory",
      imageData: PNG_BYTES,
    });
    mocks.categoryFindFirst.mockResolvedValueOnce(null);

    const res = await publicGalleryImage(
      new NextRequest("http://localhost/api/v1/gallery/99/image"),
      { params: Promise.resolve({ id: "99" }) },
    );

    expect(res.status).toBe(404);
  });

  it("rejects SVG or invalid image bytes on the public image endpoint", async () => {
    mocks.galleryFindUnique.mockResolvedValueOnce({
      category: "Events",
      imageData: SVG_BYTES,
    });
    mocks.categoryFindFirst.mockResolvedValueOnce({ id: 1 });

    const res = await publicGalleryImage(
      new NextRequest("http://localhost/api/v1/gallery/42/image"),
      { params: Promise.resolve({ id: "42" }) },
    );

    expect(res.status).toBe(415);
  });

  it("keeps admin gallery routes protected against unauthenticated requests", async () => {
    const listRes = await adminGalleryList(new NextRequest("http://localhost/api/admin/gallery"));
    expect(listRes.status).toBe(401);

    const imgRes = await adminGalleryImage(
      new NextRequest("http://localhost/api/admin/gallery/42/image"),
      { params: Promise.resolve({ id: "42" }) },
    );
    expect(imgRes.status).toBe(401);
  });
});
