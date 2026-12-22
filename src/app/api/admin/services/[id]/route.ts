import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminServiceId, parseAdminServicePatch } from "@/server/modules/services/service.admin.schema";
import { serviceAdminService } from "@/server/modules/services/service.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/services/:id – update service details or toggle active status (slug is immutable). */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.services.update", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminServiceId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminServicePatch(body);
    const updated = await serviceAdminService.updateService(id, input, admin, log);
    return jsonSuccess(updated, requestId);
  })(request);
}
