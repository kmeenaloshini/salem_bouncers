import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  parseAdminBookingId,
  parseAdminBookingStatusUpdate,
} from "@/server/modules/bookings/booking.admin.schema";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/bookings/:id/status – validate and record a booking status transition. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.updateStatus", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminBookingStatusUpdate(body);
    const data = await bookingAdminService.updateBookingStatus(id, input.status, input.note, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
