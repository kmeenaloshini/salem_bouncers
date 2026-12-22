import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { staffRepository } from "@/server/modules/staff/staff.repository";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/v1/staff-photos/:id – serve persisted staff profile photo bytes safely. */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid photo ID" }, { status: 400 });
  }

  const photo = await staffRepository.getPhotoById(id);
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(photo.data), {
    status: 200,
    headers: {
      "Content-Type": photo.mimeType,
      "Cache-Control": "public, max-age=3600, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
