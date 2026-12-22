import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { resolveDashboardPeriod } from "@/server/modules/dashboard/dashboard.admin.schema";
import { dashboardAdminService } from "@/server/modules/dashboard/dashboard.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/dashboard – aggregated PostgreSQL operational & activity metrics. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.dashboard", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const period = resolveDashboardPeriod(req.nextUrl.searchParams);
    const data = await dashboardAdminService.getDashboard(period, log);
    return jsonSuccess(data, requestId);
  })(request);
}
