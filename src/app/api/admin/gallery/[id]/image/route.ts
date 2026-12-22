import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// Next.js 14 passes params as an object; Next.js 15+ passes a Promise.
// Awaiting works with both versions.
type RouteContext = {
  params: { id: string } | Promise<{ id: string }>;
};

// GET - Return the original image bytes stored in PostgreSQL.
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid image ID" }, { status: 400 });
    }

    const image = await prisma.gallery.findUnique({
      where: { id },
      select: {
        imageData: true,
        mimeType: true,
      },
    });

    if (!image || !image.imageData) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const imageBytes = Buffer.from(image.imageData);
    const contentType = image.mimeType || "application/octet-stream";

    return new NextResponse(imageBytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(imageBytes.byteLength),
        "Cache-Control": "public, max-age=3600, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Gallery image error:", error);
    return NextResponse.json({ error: "Failed to load image" }, { status: 500 });
  }
}