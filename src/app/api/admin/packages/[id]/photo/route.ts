import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { notFound, validationError } from "@/server/lib/errors";
import { jsonSuccess, readMultipartFormData, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminPackageId } from "@/server/modules/packages/package.admin.schema";
import { packageAdminService } from "@/server/modules/packages/package.admin.service";
import {
  MAX_STAFF_PHOTO_BYTES,
  validateUploadedStaffPhoto,
} from "@/server/modules/staff/staff.admin.schema";
import { deletePackagePhoto, savePackagePhoto } from "@/server/storage/packagePhotoStorage";
import { prisma } from "@/server/db/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SINGLE_PHOTO_MULTIPART_BYTES = MAX_STAFF_PHOTO_BYTES + 64 * 1024;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/packages/:id/photo – validate and store an optional package image. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.packages.uploadPhoto", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminPackageId(rawId);

    const existing = await prisma.servicePackage.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw notFound("Package not found.");

    const formData = await readMultipartFormData(req, MAX_SINGLE_PHOTO_MULTIPART_BYTES);
    const file = formData.get("photo");
    if (!(file instanceof File)) {
      throw validationError({ photo: "Select an image file to upload." });
    }

    const validated = await validateUploadedStaffPhoto(file);
    const imageUrl = await savePackagePhoto(id, validated);
    log.info("admin package photo updated", {
      packageId: id,
      sizeBytes: validated.sizeBytes,
      adminId: admin.adminId,
    });

    const updated = await packageAdminService.getPackageById(id);
    if (!updated) throw notFound("Package not found.");
    return jsonSuccess({ ...updated, imageUrl }, requestId);
  })(request);
}

/** DELETE /api/admin/packages/:id/photo – remove an optional package image. */
export async function DELETE(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.packages.deletePhoto", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminPackageId(rawId);

    const existing = await prisma.servicePackage.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw notFound("Package not found.");

    await deletePackagePhoto(id);
    log.info("admin package photo deleted", {
      packageId: id,
      adminId: admin.adminId,
    });

    const updated = await packageAdminService.getPackageById(id);
    if (!updated) throw notFound("Package not found.");
    return jsonSuccess({ ...updated, imageUrl: null }, requestId);
  })(request);
}
