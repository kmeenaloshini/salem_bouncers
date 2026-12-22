import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminReplaceStaff } from "@/server/modules/assignments/assignment.admin.schema";
import { assignmentAdminService } from "@/server/modules/assignments/assignment.admin.service";
import { parseAdminBookingId } from "@/server/modules/bookings/booking.admin.schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** POST /api/admin/bookings/:id/assignments/replace – transactionally replace an assigned staff member. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.assignments.replace", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminReplaceStaff(body);
    const data = await assignmentAdminService.replaceStaff(id, input, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
