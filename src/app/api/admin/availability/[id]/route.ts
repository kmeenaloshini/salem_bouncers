import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  parseAdminAvailabilityId,
  parseAdminAvailabilityPatch,
} from "@/server/modules/availability/availability.admin.schema";
import { availabilityAdminService } from "@/server/modules/availability/availability.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/availability/:id – edit or reactivate/cancel an unavailability block. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.availability.update", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminAvailabilityId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminAvailabilityPatch(body);
    const updated = await availabilityAdminService.updateAvailability(id, input, admin, log);
    return jsonSuccess(updated, requestId);
  })(request);
}

/** DELETE /api/admin/availability/:id – soft-cancel an unavailability block safely. */
export async function DELETE(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.availability.cancel", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminAvailabilityId(rawId);
    const cancelled = await availabilityAdminService.cancelAvailability(id, admin, log);
    return jsonSuccess(cancelled, requestId);
  })(request);
}
