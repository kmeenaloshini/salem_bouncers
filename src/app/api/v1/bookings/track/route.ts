import { BOOKING_LIMITS } from "@/lib/booking-constants";
import { getEnv } from "@/server/config/env";
import { getClientIp } from "@/server/lib/client-ip";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { bookingService } from "@/server/modules/bookings/booking.service";
import { hashBookingIdentifier } from "@/server/rate-limit/booking-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/v1/bookings/track – look up booking status using reference number + matching email. */
export const POST = withApiHandler("bookings.track", async (request, { requestId, log }) => {
  const env = getEnv();
  assertAllowedOrigin(request.headers);

  const clientIp = getClientIp(request.headers, env.CLIENT_IP_HEADER, env.TRUSTED_PROXY_HOPS);
  const ipHash = clientIp ? hashBookingIdentifier("ip", clientIp) : null;
  if (!clientIp) {
    log.warn("client IP unavailable on booking tracking lookup");
  }

  const body = await readJsonBody(request, BOOKING_LIMITS.maxBodyBytes);
  const data = await bookingService.track(body, { ipHash, log });
  return jsonSuccess(data, requestId);
});
