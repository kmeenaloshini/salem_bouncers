import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const isUniqueError = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";

// GET - admin: all categories | customer (?view=customer): only visible ones
export async function GET(request: NextRequest) {
  try {
    const view = request.nextUrl.searchParams.get("view");

    const categories = await prisma.adminGalleryCategory.findMany({
      where: view === "customer" ? { isVisible: true } : undefined,
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, isVisible: true },
    });

    return NextResponse.json({ categories });
  } catch (error) {
    console.error("Category fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

// POST - admin creates a category (instantly visible to customers)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();

    if (!name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const category = await prisma.adminGalleryCategory.create({
      data: { name, isVisible: body.isVisible !== false },
      select: { id: true, name: true, isVisible: true },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error("Category create error:", error);

    if (isUniqueError(error)) {
      return NextResponse.json({ error: "This category already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

// PATCH - rename and/or show/hide for customers
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Valid category ID is required" }, { status: 400 });
    }

    const data: { name?: string; isVisible?: boolean } = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) {
        return NextResponse.json({ error: "Category name cannot be empty" }, { status: 400 });
      }
      data.name = name;
    }

    if (body.isVisible !== undefined) {
      if (typeof body.isVisible !== "boolean") {
        return NextResponse.json({ error: "isVisible must be true or false" }, { status: 400 });
      }
      data.isVisible = body.isVisible;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const existing = await prisma.adminGalleryCategory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const renaming = data.name !== undefined && data.name !== existing.name;

    // Rename the category and its images together so no image is orphaned.
    const [, category] = await prisma.$transaction([
      prisma.gallery.updateMany({
        where: { category: existing.name },
        data: renaming ? { category: data.name! } : { category: existing.name },
      }),
      prisma.adminGalleryCategory.update({
        where: { id },
        data,
        select: { id: true, name: true, isVisible: true },
      }),
    ]);

    return NextResponse.json(category);
  } catch (error) {
    console.error("Category update error:", error);

    if (isUniqueError(error)) {
      return NextResponse.json({ error: "This category name already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

// DELETE - removes the category (and therefore it vanishes for customers).
// If images use it, the request is refused unless { deleteImages: true } is sent.
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const id = Number(body.id);
    const deleteImages = body.deleteImages === true;

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Valid category ID is required" }, { status: 400 });
    }

    const category = await prisma.adminGalleryCategory.findUnique({ where: { id } });
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const imageCount = await prisma.gallery.count({ where: { category: category.name } });

    if (imageCount > 0 && !deleteImages) {
      return NextResponse.json(
        {
          error: `This category contains ${imageCount} image(s).`,
          imageCount,
          needsConfirm: true,
        },
        { status: 409 }
      );
    }

    await prisma.$transaction([
      prisma.gallery.deleteMany({ where: { category: category.name } }),
      prisma.adminGalleryCategory.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true, message: "Category deleted successfully" });
  } catch (error) {
    console.error("Category delete error:", error);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}