import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseAdminBookingListQuery } from "@/server/modules/bookings/booking.admin.schema";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/bookings – list bookings with search, filters, and pagination. */
export const GET = withApiHandler("admin.bookings.list", async (request, { requestId, log }) => {
  await requireAdmin(request);
  const query = parseAdminBookingListQuery(request.nextUrl.searchParams);
  const data = await bookingAdminService.listBookings(query, log);
  return jsonSuccess(data, requestId);
});
