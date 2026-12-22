import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseAdminReportQuery } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";
import { formatReportCsv } from "@/server/modules/finance/reports.repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/reports – generate paginated financial reports or CSV exports. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.reports.get", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const query = parseAdminReportQuery(req.nextUrl.searchParams);
    const report = await financeAdminService.getReport(query, log);

    if (query.format === "csv") {
      const csv = formatReportCsv(report);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="salem-bouncers-${report.type}.csv"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return jsonSuccess(report, requestId);
  })(request);
}
