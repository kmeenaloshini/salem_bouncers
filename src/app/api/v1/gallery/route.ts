import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { withApiHandler } from "@/server/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET: Public customer gallery listing — returns only visible categories and their images.
export const GET = withApiHandler("v1.gallery.list", async (_req, { requestId }) => {
  const [categories, deletedStaticImages] = await Promise.all([
    prisma.adminGalleryCategory.findMany({
      where: { isVisible: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    prisma.deletedStaticGallery.findMany({ select: { imageId: true } }),
  ]);

  const categoryNames = categories.map((category) => category.name);
  const images = categoryNames.length
    ? await prisma.gallery.findMany({
        where: { category: { in: categoryNames } },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, category: true, createdAt: true },
      })
    : [];

  return NextResponse.json(
    {
      categories,
      images: images.map((image) => ({
        ...image,
        url: `/api/v1/gallery/${image.id}/image`,
        date: image.createdAt.toISOString(),
      })),
      deletedStaticIds: deletedStaticImages.map((image) => image.imageId),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Request-Id": requestId,
      },
    },
  );
});
