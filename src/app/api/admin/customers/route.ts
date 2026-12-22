import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseAdminCustomerListQuery } from "@/server/modules/customers/customer.admin.schema";
import { customerAdminService } from "@/server/modules/customers/customer.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/customers – paginated customer directory aggregated by normalized phone. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.customers.list", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const query = parseAdminCustomerListQuery(req.nextUrl.searchParams);
    const data = await customerAdminService.listCustomers(query, log);
    return jsonSuccess(data, requestId);
  })(request);
}
