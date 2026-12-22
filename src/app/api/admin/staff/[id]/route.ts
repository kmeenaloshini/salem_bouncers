import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminStaffId, parseAdminStaffPatch } from "@/server/modules/staff/staff.admin.schema";
import { staffAdminService } from "@/server/modules/staff/staff.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/staff/:id – update staff profile or toggle active status. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.staff.update", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminStaffId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminStaffPatch(body);
    const updated = await staffAdminService.updateStaff(id, input, admin, log);
    return jsonSuccess(updated, requestId);
  })(request);
}
