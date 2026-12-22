import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseFinanceId, parseReversalInput } from "@/server/modules/finance/finance.admin.schema";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/finance/receipts/:id/reverse – reverse a customer receipt with audit trail. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.finance.reverseReceipt", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const receiptId = parseFinanceId(rawId, "receipt ID");
    const body = await readJsonBody(req, 4096);
    const input = parseReversalInput(body);
    const data = await financeAdminService.reverseReceipt(receiptId, input.reason, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
