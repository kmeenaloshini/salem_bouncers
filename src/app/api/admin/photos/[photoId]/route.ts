
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/requireAdmin";
import { readPhoto } from "@/server/storage/photoStorage";
import { notFound, route } from "@/server/http";
import { uuidSchema } from "@/server/validation/application";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/photos/:photoId — streams one applicant photo. Admins only; never cached publicly. */
export const GET = route(
  async (
    _req: Request,
    { params }: { params: Promise<{ photoId: string }> }
  ) => {
    const { photoId } = await params;

    await requireAdmin();

    if (!uuidSchema.safeParse(photoId).success) {
      throw notFound("Photo not found.");
    }

    const p = await prisma.applicationPhoto.findUnique({
      where: { id: photoId },
    });

    if (!p) throw notFound("Photo not found.");

    let bytes: Buffer;

    try {
      bytes = await readPhoto(p.storagePath);
    } catch {
      throw notFound("The photo file is missing from storage.");
    }

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": p.mimeType,
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${p.viewType.toLowerCase()}.${p.mimeType === "image/png" ? "png" : "jpg"}"`,
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      },
    });
  }
);
