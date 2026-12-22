import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseCreateCommissionSetting } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/finance/commissions/settings – append a new global commission percentage setting. */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.finance.createCommissionSetting", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const body = await readJsonBody(req, 4096);
    const input = parseCreateCommissionSetting(body);
    const data = await financeAdminService.createCommissionSetting(input, admin, log);
    return jsonSuccess(data, requestId, { status: 201 });
  })(request);
}
