import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminPackageCreate } from "@/server/modules/packages/package.admin.schema";
import { packageAdminService } from "@/server/modules/packages/package.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

/** GET /api/admin/packages – list all packages with included services & staff. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.packages.list", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const data = await packageAdminService.listPackages(log);
    return jsonSuccess(data, requestId);
  })(request);
}

/** POST /api/admin/packages – create a new service package. */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.packages.create", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminPackageCreate(body);
    const created = await packageAdminService.createPackage(input, admin, log);
    return jsonSuccess(created, requestId, { status: 201 });
  })(request);
}
