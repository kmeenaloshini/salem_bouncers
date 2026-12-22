
import { requireAdmin } from "@/server/auth/requireAdmin";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { acceptApplication } from "@/server/services/applicationService";
import { notFound, ok, route } from "@/server/http";
import { uuidSchema } from "@/server/validation/application";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/applications/:id/accept — status → ACCEPTED and a Staff record, in one transaction. */
export const POST = route(
  async (
    req: Request,
    { params }: { params: Promise<{ id: string }> }
  ) => {
    assertAllowedOrigin(req.headers);
    const { id } = await params;

    const admin = await requireAdmin();

    if (!uuidSchema.safeParse(id).success) {
      throw notFound("Application not found.");
    }

    return ok(await acceptApplication(id, admin.id));
  }
);
