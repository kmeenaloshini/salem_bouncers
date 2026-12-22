import { jsonSuccess, withApiHandler } from "@/server/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lightweight liveness probe (does not query PostgreSQL). Returns no configuration or customer data. */
export const GET = withApiHandler("health.live", async (_request, { requestId }) => {
  return jsonSuccess({ status: "ok" }, requestId);
});
