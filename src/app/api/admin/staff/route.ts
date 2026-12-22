import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { validationError } from "@/server/lib/errors";
import { jsonSuccess, readMultipartFormData, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  MAX_STAFF_PHOTO_BYTES,
  parseAdminStaffCreate,
  validateUploadedStaffPhoto,
} from "@/server/modules/staff/staff.admin.schema";
import { staffAdminService } from "@/server/modules/staff/staff.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 2 images (2 MB each) + JSON payload + multipart boundary overhead.
const MAX_STAFF_CREATE_MULTIPART_BYTES = MAX_STAFF_PHOTO_BYTES * 2 + 128 * 1024;

/** GET /api/admin/staff – list all staff profiles (including private salary/commission fields). */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.staff.list", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const data = await staffAdminService.listStaff(log);
    return jsonSuccess(data, requestId);
  })(request);
}

/** POST /api/admin/staff – create a new staff profile with required Image 1 and optional Image 2. */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.staff.create", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);

    const formData = await readMultipartFormData(req, MAX_STAFF_CREATE_MULTIPART_BYTES);
    const rawPayload = formData.get("payload");
    if (typeof rawPayload !== "string") {
      throw validationError({ payload: "Staff profile details are required." });
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawPayload);
    } catch {
      throw validationError({ payload: "Invalid JSON payload." });
    }
    const input = parseAdminStaffCreate(parsedJson);

    const photo1 = formData.get("photo1");
    if (!(photo1 instanceof File) || photo1.size === 0) {
      throw validationError({ photo1: "Staff Image 1 is required." });
    }
    const primary = await validateUploadedStaffPhoto(photo1, "photo1");

    const photo2 = formData.get("photo2");
    const secondary =
      photo2 instanceof File && photo2.size > 0
        ? await validateUploadedStaffPhoto(photo2, "photo2")
        : null;

    const created = await staffAdminService.createStaff(input, admin, log, { primary, secondary });
    return jsonSuccess(created, requestId, { status: 201 });
  })(request);
}
