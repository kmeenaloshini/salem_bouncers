import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { notFound, unsupportedMediaType, validationError } from "@/server/lib/errors";
import { withApiHandler } from "@/server/lib/http";
import { detectImageMimeFromBytes } from "@/server/modules/staff/staff.admin.schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET: Public customer gallery image — serves verified JPEG/PNG/WebP bytes only for visible categories.
export async function GET(request: NextRequest, { params }: RouteContext) {
  return withApiHandler("v1.gallery.image", async (_req, { requestId }) => {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw validationError({ id: "Invalid image ID." });
    }

    const image = await prisma.gallery.findUnique({
      where: { id },
      select: {
        category: true,
        imageData: true,
      },
    });

    if (!image || !image.imageData) {
      throw notFound("Image not found.");
    }

    const visibleCategory = await prisma.adminGalleryCategory.findFirst({
      where: { name: image.category, isVisible: true },
      select: { id: true },
    });

    if (!visibleCategory) {
      throw notFound("Image not found.");
    }

    const imageBytes = new Uint8Array(image.imageData);
    const verifiedMime = detectImageMimeFromBytes(imageBytes);
    if (!verifiedMime) {
      throw unsupportedMediaType();
    }

    return new NextResponse(imageBytes, {
      status: 200,
      headers: {
        "Content-Type": verifiedMime,
        "Content-Length": String(imageBytes.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        "X-Request-Id": requestId,
      },
    });
  })(request);
}
