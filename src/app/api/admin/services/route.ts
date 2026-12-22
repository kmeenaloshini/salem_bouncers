import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminServiceCreate } from "@/server/modules/services/service.admin.schema";
import { serviceAdminService } from "@/server/modules/services/service.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

/** GET /api/admin/services – list all services (active and inactive) with dependency counts. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.services.list", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const data = await serviceAdminService.listServices(log);
    return jsonSuccess(data, requestId);
  })(request);
}

/** POST /api/admin/services – create a new service. */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.services.create", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminServiceCreate(body);
    const created = await serviceAdminService.createService(input, admin, log);
    return jsonSuccess(created, requestId, { status: 201 });
  })(request);
}
