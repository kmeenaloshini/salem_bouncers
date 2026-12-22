import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseReportsAnalyticsQuery } from "@/server/modules/reports/reports.analytics.schema";
import { reportsAnalyticsService } from "@/server/modules/reports/reports.analytics.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/reports/analytics
 * Dynamic report data (cards, chart series, breakdowns) for the Admin Reports screen.
 * Admin-only: `/api/admin/**` is also gated by middleware, and `requireAdmin` re-verifies the
 * signed session against the database user (fail-closed).
 *
 * Query: from, to (YYYY-MM-DD, IST) · granularity=day|week|month|year · dateBasis=booked|event ·
 *        staffId · bookingStatus · paymentStatus=NOT_BILLED|UNPAID|PARTIAL|PAID · paymentMethod
 */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.reports.analytics.get", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const query = parseReportsAnalyticsQuery(req.nextUrl.searchParams);
    const data = await reportsAnalyticsService.getAnalytics(query, log);
    return jsonSuccess(data, requestId);
  })(request);
}
