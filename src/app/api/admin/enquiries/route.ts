import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseAdminEnquiryListQuery } from "@/server/modules/enquiries/enquiry.admin.schema";
import { enquiryAdminService } from "@/server/modules/enquiries/enquiry.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/enquiries – list Contact Us enquiries with search, status filter and pagination. */
export const GET = withApiHandler("admin.enquiries.list", async (request, { requestId, log }) => {
  await requireAdmin(request);
  const query = parseAdminEnquiryListQuery(request.nextUrl.searchParams);
  const data = await enquiryAdminService.listEnquiries(query, log);
  return jsonSuccess(data, requestId);
});
