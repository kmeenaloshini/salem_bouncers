import { jsonSuccess, withApiHandler } from "@/server/lib/http";
import { parseCatalogFilterQuery } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/v1/bookings/catalog – public-safe services, consultancy staff profiles, and packages. */
export const GET = withApiHandler(
  "bookings.catalog",
  async (request, { requestId }) => {
    const filters = parseCatalogFilterQuery(request.nextUrl.searchParams);
    const catalog = await bookingService.getCatalog(filters);
    return jsonSuccess(catalog, requestId);
  },
);
