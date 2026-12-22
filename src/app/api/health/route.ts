import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { enquiryRepository } from "@/server/modules/enquiries/enquiry.repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Readiness probe (checks database reachability). Returns no configuration or customer data. */
export const GET = withApiHandler("health", async (_request, { requestId }) => {
  await enquiryRepository.ping();
  return jsonSuccess({ status: "ok" }, requestId);
});
