import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  parseAdminEnquiryId,
  parseAdminEnquiryStatusUpdate,
} from "@/server/modules/enquiries/enquiry.admin.schema";
import { enquiryAdminService } from "@/server/modules/enquiries/enquiry.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_STATUS_BODY_BYTES = 1024;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/enquiries/:id – fetch full Contact Us enquiry details. */
export async function GET(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.enquiries.detail", async (req, { requestId, log }) => {
    await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminEnquiryId(rawId);
    const data = await enquiryAdminService.getEnquiry(id, log);
    return jsonSuccess(data, requestId);
  })(request);
}

/** PATCH /api/admin/enquiries/:id – update enquiry status. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return withApiHandler("admin.enquiries.updateStatus", async (req, { requestId, log }) => {
    assertAllowedOrigin(req.headers);
    const admin = await requireAdmin(req);
    const { id: rawId } = await context.params;
    const id = parseAdminEnquiryId(rawId);
    const body = await readJsonBody(req, MAX_STATUS_BODY_BYTES);
    const input = parseAdminEnquiryStatusUpdate(body);
    const data = await enquiryAdminService.updateEnquiryStatus(id, input.status, admin, log);
    return jsonSuccess(data, requestId);
  })(request);
}
