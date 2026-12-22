import { buildClearedSessionCookie } from "@/server/auth/session";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/logout — clears the admin session cookie (POST-only). */
export const POST = withApiHandler("auth.logout", async (request, { requestId }) => {
  assertAllowedOrigin(request.headers);

  const response = jsonSuccess({ loggedOut: true }, requestId);
  response.cookies.set(buildClearedSessionCookie());
  return response;
});
