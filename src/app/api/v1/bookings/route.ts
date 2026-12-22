import { BOOKING_LIMITS } from "@/lib/booking-constants";
import type { BookingCreatedData } from "@/types/booking-api";
import { getEnv } from "@/server/config/env";
import { getClientIp } from "@/server/lib/client-ip";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin, readIdempotencyKey } from "@/server/lib/request-guards";
import { bookingService } from "@/server/modules/bookings/booking.service";
import {
  enforceBookingIpRateLimit,
  hashBookingIdentifier,
} from "@/server/rate-limit/booking-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SUCCESS_MESSAGE =
  "Thank you. Your booking request has been received and is pending review. Our team will contact you shortly.";

function sanitizeUserAgent(value: string | null): string | null {
  if (!value) return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 255);
  return cleaned || null;
}

/** POST /api/v1/bookings – create a customer booking request. */
export const POST = withApiHandler("bookings.create", async (request, { requestId, log }) => {
  const env = getEnv();

  assertAllowedOrigin(request.headers);
  const idempotencyKey = readIdempotencyKey(request.headers);

  const clientIp = getClientIp(request.headers, env.CLIENT_IP_HEADER, env.TRUSTED_PROXY_HOPS);
  let ipHash: string | null = null;
  if (clientIp) {
    ipHash = hashBookingIdentifier("ip", clientIp);
    await enforceBookingIpRateLimit(ipHash);
  } else {
    log.warn("client IP unavailable: skipping booking IP rate limit");
  }

  const body = await readJsonBody(request, BOOKING_LIMITS.maxBodyBytes);

  const outcome = await bookingService.submit(body, {
    idempotencyKey,
    ipHash,
    userAgent: sanitizeUserAgent(request.headers.get("user-agent")),
    log,
  });

  if (outcome.kind === "honeypot") {
    const fake: BookingCreatedData = {
      referenceNumber: `SB-BKG-${String(100000 + Math.floor(Math.random() * 900000))}`,
      bookingModel: "CONSULTANCY",
      status: "PENDING",
      submittedAt: new Date().toISOString(),
      message: SUCCESS_MESSAGE,
    };
    return jsonSuccess(fake, requestId, { status: 201 });
  }

  const data: BookingCreatedData = {
    referenceNumber: outcome.receipt.referenceNumber,
    bookingModel: outcome.receipt.bookingModel,
    status: outcome.receipt.status,
    submittedAt: outcome.receipt.submittedAt.toISOString(),
    message: SUCCESS_MESSAGE,
  };

  return outcome.kind === "replayed"
    ? jsonSuccess(data, requestId, { status: 200, headers: { "Idempotent-Replayed": "true" } })
    : jsonSuccess(data, requestId, { status: 201 });
});
