import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/bookings/packages – list active catalogue packages for admin quotation selection. */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.bookings.packages", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const packages = await bookingAdminService.listActivePackages(log);
    return jsonSuccess({ packages }, requestId);
  })(request);
}
