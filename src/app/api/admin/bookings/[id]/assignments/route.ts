import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { parseAdminAssignStaff } from "@/server/modules/assignments/assignment.admin.schema";
import { assignmentAdminService } from "@/server/modules/assignments/assignment.admin.service";
import { parseAdminBookingId } from "@/server/modules/bookings/booking.admin.schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/bookings/:id/assignments – view active and historical staff assignments. */
export async function GET(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.assignments.list", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const data = await assignmentAdminService.listAssignments(id, log);
    return jsonSuccess(data, requestId);
  })(request);
}

/** POST /api/admin/bookings/:id/assignments – explicitly assign one or more available staff members. */
export async function POST(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.bookings.assignments.create", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminBookingId(rawId);
    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const input = parseAdminAssignStaff(body);
    const data = await assignmentAdminService.assignStaff(id, input, admin, log);
    return jsonSuccess(data, requestId, { status: 201 });
  })(request);
}
