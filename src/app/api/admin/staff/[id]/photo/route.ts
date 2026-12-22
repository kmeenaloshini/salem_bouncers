import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { validationError } from "@/server/lib/errors";
import { jsonSuccess, readMultipartFormData, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  MAX_STAFF_PHOTO_BYTES,
  parseAdminStaffId,
  parsePhotoSlot,
  validateUploadedStaffPhoto,
} from "@/server/modules/staff/staff.admin.schema";
import { staffAdminService } from "@/server/modules/staff/staff.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SINGLE_PHOTO_MULTIPART_BYTES = MAX_STAFF_PHOTO_BYTES + 64 * 1024;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/staff/:id/photo – validate and persistently store staff profile photo (slot 1 or 2) in PostgreSQL. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.staff.uploadPhoto", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminStaffId(rawId);

    const formData = await readMultipartFormData(req, MAX_SINGLE_PHOTO_MULTIPART_BYTES);
    const slot = parsePhotoSlot(formData.get("slot"));
    const file = formData.get("photo");
    if (!(file instanceof File)) {
      throw validationError({ photo: "Select an image file to upload." });
    }

    const validated = await validateUploadedStaffPhoto(file);
    const updated = await staffAdminService.uploadStaffPhoto(id, validated, admin, log, slot);
    return jsonSuccess(updated, requestId);
  })(request);
}

/** DELETE /api/admin/staff/:id/photo?slot=2 – remove the optional second staff image while preserving image 1. */
export async function DELETE(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.staff.deletePhoto", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminStaffId(rawId);

    const slot = parsePhotoSlot(req.nextUrl.searchParams.get("slot"));
    if (slot !== 2) {
      throw validationError({ slot: "Staff Image 1 is required and cannot be deleted." });
    }

    const updated = await staffAdminService.deleteSecondaryPhoto(id, admin, log);
    return jsonSuccess(updated, requestId);
  })(request);
}
