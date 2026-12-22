import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { assignmentAdminService } from "@/server/modules/assignments/assignment.admin.service";
import { parseAdminBookingId } from "@/server/modules/bookings/booking.admin.schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/bookings/:id/availability – check staff availability for a booking's IST event interval. */
export async function GET(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.availability", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const data = await assignmentAdminService.checkBookingAvailability(id, log);
    return jsonSuccess(data, requestId);
  })(request);
}
