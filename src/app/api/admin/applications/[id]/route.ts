
import { requireAdmin } from "@/server/auth/requireAdmin";
import { getApplication } from "@/server/services/applicationService";
import { notFound, ok, route } from "@/server/http";
import { uuidSchema } from "@/server/validation/application";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/applications/:id — one application with all fields and its four photos. */
export const GET = route(
  async (
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await params;

    await requireAdmin();

    if (!uuidSchema.safeParse(id).success) {
      throw notFound("Application not found.");
    }

    return ok({
      application: await getApplication(id),
    });
  }
);
