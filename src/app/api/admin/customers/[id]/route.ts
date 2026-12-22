import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { decodeCustomerId } from "@/server/modules/customers/customer.admin.schema";
import { customerAdminService } from "@/server/modules/customers/customer.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/customers/:id – full booking and enquiry history for a customer identity. */
export async function GET(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.customers.detail", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const { id: rawId } = await context.params;
    const normalizedPhone = decodeCustomerId(rawId);
    const data = await customerAdminService.getCustomer(normalizedPhone, log);
    return jsonSuccess(data, requestId);
  })(request);
}
