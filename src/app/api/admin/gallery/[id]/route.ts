import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// Next.js 15+: route params are a Promise and must be awaited.
type RouteContext = { params: Promise<{ id: string }> };

// PATCH - Update an uploaded gallery photo. The customer gallery reads the
// same Gallery record, so title/category/image changes appear there as well.
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Only uploaded photos can be edited" }, { status: 400 });
    }

    const existingImage = await prisma.gallery.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existingImage) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    if (!category) {
      return NextResponse.json({ error: "Please select a category" }, { status: 400 });
    }

    const existingCategory = await prisma.adminGalleryCategory.findUnique({
      where: { name: category },
      select: { name: true },
    });
    if (!existingCategory) {
      return NextResponse.json({ error: "Selected category does not exist" }, { status: 400 });
    }

    const file = formData.get("file");
    if (file !== null && !(file instanceof File)) {
      return NextResponse.json({ error: "Invalid image file" }, { status: 400 });
    }
    if (file instanceof File) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Image must be below 10 MB" }, { status: 400 });
      }
    }

    // Build the update data separately so TypeScript can type-check it.
    const data: Prisma.GalleryUpdateInput = {
      title,
      category: existingCategory.name,
    };

    if (file instanceof File) {
      data.imageData = Buffer.from(await file.arrayBuffer());
      data.mimeType = file.type;
      }

    const updated = await prisma.gallery.update({
      where: { id },
      data,
      select: { id: true, title: true, category: true, createdAt: true },
    });

    return NextResponse.json({
      ...updated,
      url: `/api/admin/gallery/${updated.id}/image`,
      date: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("Gallery update error:", error);
    return NextResponse.json({ error: "Failed to update gallery photo" }, { status: 500 });
  }
}

// DELETE - Delete selected static or uploaded gallery image
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id === 0) {
      return NextResponse.json(
        { error: "Invalid image ID" },
        { status: 400 }
      );
    }

    // STATIC IMAGE DELETE
    // Static image IDs are sent as negative numbers from frontend.
    if (id < 0) {
      const staticImageId = Math.abs(id);

      await prisma.deletedStaticGallery.upsert({
        where: {
          imageId: staticImageId,
        },
        update: {},
        create: {
          imageId: staticImageId,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Static image permanently deleted",
        id: staticImageId,
        source: "static",
      });
    }

    // DATABASE UPLOADED IMAGE DELETE
    const existingImage = await prisma.gallery.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existingImage) {
      return NextResponse.json(
        { error: "Image not found" },
        { status: 404 }
      );
    }

    await prisma.gallery.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Uploaded image deleted successfully",
      id,
      source: "database",
    });
  } catch (error) {
    console.error("Gallery delete error:", error);

    return NextResponse.json(
      { error: "Failed to delete image" },
      { status: 500 }
    );
  }
}