import { prisma } from "@/server/db/prisma";
import { jsonSuccess, withApiHandler } from "@/server/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/services – public read-only list of active services. */
export const GET = withApiHandler("services.list", async (_req, { requestId }) => {
  const services = await prisma.service.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
      description: true,
    },
  });

  return jsonSuccess(services, requestId);
});
