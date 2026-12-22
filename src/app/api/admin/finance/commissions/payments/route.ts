import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseCreateCommissionPayment } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/finance/commissions/payments – record a commission payment. */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.finance.recordCommissionPayment", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const body = await readJsonBody(req, 8192);
    const input = parseCreateCommissionPayment(body);
    const data = await financeAdminService.recordCommissionPayment(input, admin, log);
    return jsonSuccess(data, requestId, { status: data.deduplicated ? 200 : 201 });
  })(request);
}
