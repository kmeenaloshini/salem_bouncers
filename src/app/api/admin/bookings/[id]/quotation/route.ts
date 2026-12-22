import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  parseAdminBookingId,
  parseAdminBookingQuotationUpdate,
} from "@/server/modules/bookings/booking.admin.schema";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/bookings/:id/quotation – create or update booking quotation with audit trail. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.updateQuotation", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminBookingQuotationUpdate(body);
    const data = await bookingAdminService.updateBookingQuotation(
      id,
      input,
      admin,
      log,
    );
    return jsonSuccess(data, requestId);
  })(request);
}
