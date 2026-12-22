import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readPackagePhoto } from "@/server/storage/packagePhotoStorage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/v1/package-photos/:id – serves optional package image when uploaded. */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid package ID." }, { status: 400 });
  }

  const photo = await readPackagePhoto(id);
  if (!photo) {
    return NextResponse.json({ error: "Package image not found." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(photo.bytes), {
    status: 200,
    headers: {
      "Content-Type": photo.mimeType,
      "Content-Length": String(photo.bytes.byteLength),
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
