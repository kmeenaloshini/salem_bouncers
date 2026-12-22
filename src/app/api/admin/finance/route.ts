import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseFinanceOverviewQuery } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/finance – aggregated finance overview and ledgers. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.finance.overview", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const query = parseFinanceOverviewQuery(req.nextUrl.searchParams);
    const data = await financeAdminService.getOverview(query, log);
    return jsonSuccess(data, requestId);
  })(request);
}
