import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseAdminBookingId } from "@/server/modules/bookings/booking.admin.schema";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/bookings/:id – fetch full booking details and status history. */
export async function GET(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.detail", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const data = await bookingAdminService.getBooking(id, log);
    return jsonSuccess(data, requestId);
  })(request);
}
