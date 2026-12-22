import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminPackageId, parseAdminPackagePatch } from "@/server/modules/packages/package.admin.schema";
import { packageAdminService } from "@/server/modules/packages/package.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/packages/:id – update package or toggle active status. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.packages.update", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminPackageId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminPackagePatch(body);
    const updated = await packageAdminService.updatePackage(id, input, admin, log);
    return jsonSuccess(updated, requestId);
  })(request);
}
