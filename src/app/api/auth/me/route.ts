import { requireAdmin } from "@/server/auth/admin-guard";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/me — returns safe profile fields for the currently authenticated admin. */
export const GET = withApiHandler("auth.me", async (request, { requestId }) => {
  const admin = await requireAdmin(request);

  return jsonSuccess(
    {
      user: {
        id: admin.adminId,
        email: admin.email ?? "",
        name: admin.name ?? admin.label ?? "Admin",
        role: admin.role ?? "ADMIN",
      },
    },
    requestId,
  );
});
