import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminBookingId } from "@/server/modules/bookings/booking.admin.schema";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/bookings/:id/resend-notification – re-queue and attempt business notification delivery. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.resendNotification", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const data = await bookingAdminService.resendBookingNotification(id, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
