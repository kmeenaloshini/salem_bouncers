import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseEstablishReceivable, parseFinanceId } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/finance/bookings/:id/obligation – explicitly establish booking receivable. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.finance.establishReceivable", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const bookingId = parseFinanceId(rawId, "booking ID");
    const body = await readJsonBody(req, 8192);
    const input = parseEstablishReceivable(body);
    const data = await financeAdminService.establishReceivable(bookingId, input, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
