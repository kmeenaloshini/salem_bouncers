import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// GET: Admin sees all images. Customers see only images belonging to visible
// AdminGalleryCategory records. Category names are the shared source of truth.
export async function GET(request: NextRequest) {
  try {
    const view = request.nextUrl.searchParams.get("view");

    if (view === "customer") {
      const [categories, deletedStaticImages] = await Promise.all([
        prisma.adminGalleryCategory.findMany({
          where: { isVisible: true },
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true },
        }),
        prisma.deletedStaticGallery.findMany({ select: { imageId: true } }),
      ]);

      const categoryNames = categories.map((category) => category.name);
      const images = categoryNames.length
        ? await prisma.gallery.findMany({
            where: { category: { in: categoryNames } },
            orderBy: { createdAt: "desc" },
            select: { id: true, title: true, category: true, createdAt: true },
          })
        : [];

      return NextResponse.json({
        categories,
        images: images.map((image) => ({
          ...image,
          url: `/api/admin/gallery/${image.id}/image`,
          date: image.createdAt.toISOString(),
        })),
        deletedStaticIds: deletedStaticImages.map((image) => image.imageId),
      });
    }

    // Admin view: all uploaded images and deleted static-image IDs.
    const [images, deletedStaticImages] = await Promise.all([
      prisma.gallery.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, category: true, createdAt: true },
      }),
      prisma.deletedStaticGallery.findMany({ select: { imageId: true } }),
    ]);

    return NextResponse.json({
      images: images.map((image) => ({
        ...image,
        url: `/api/admin/gallery/${image.id}/image`,
        date: image.createdAt.toISOString(),
      })),
      deletedStaticIds: deletedStaticImages.map((image) => image.imageId),
    });
  } catch (error) {
    console.error("Gallery fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch gallery images" }, { status: 500 });
  }
}

// POST: Upload one or more images into an existing admin category.
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const title = String(formData.get("title") || "Gallery Image").trim();
    const category = String(formData.get("category") || "").trim();

    if (!category) {
      return NextResponse.json({ error: "Please select a category" }, { status: 400 });
    }

    const existingCategory = await prisma.adminGalleryCategory.findUnique({
      where: { name: category },
      select: { id: true, name: true },
    });

    if (!existingCategory) {
      return NextResponse.json(
        { error: "Selected category does not exist. Refresh and try again." },
        { status: 400 }
      );
    }

    // Support both "file" (Admin old UI) and "files" (multiple upload UI)
const files = [
  ...formData.getAll("file"),
  ...formData.getAll("files"),
].filter((item): item is File => item instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "Please select at least one image" }, { status: 400 });
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Each image must be below 10 MB" }, { status: 400 });
      }
    }

    const uploaded = await Promise.all(
      files.map(async (file) => {
        const imageData = Buffer.from(await file.arrayBuffer());
        return prisma.gallery.create({
          data: { title, category: existingCategory.name, imageData, mimeType: file.type },
          select: { id: true, title: true, category: true, createdAt: true },
        });
      })
    );

    return NextResponse.json(
      uploaded.map((image) => ({
        ...image,
        url: `/api/admin/gallery/${image.id}/image`,
        date: image.createdAt.toISOString(),
      })),
      { status: 201 }
    );
  } catch (error) {
    console.error("Gallery upload error:", error);
    return NextResponse.json({ error: "Failed to upload images" }, { status: 500 });
  }
}