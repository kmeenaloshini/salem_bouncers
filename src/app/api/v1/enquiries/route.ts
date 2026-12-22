import { ENQUIRY_LIMITS } from "@/lib/enquiry-constants";
import type { EnquiryCreatedData } from "@/types/enquiry-api";
import { getEnv } from "@/server/config/env";
import { getClientIp } from "@/server/lib/client-ip";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin, readIdempotencyKey } from "@/server/lib/request-guards";
import { enquiryService } from "@/server/modules/enquiries/enquiry.service";
import { enforceIpRateLimit, hashIdentifier } from "@/server/rate-limit/enquiry-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SUCCESS_MESSAGE = "Thank you. Your enquiry has been received and our team will contact you shortly.";

function sanitizeUserAgent(value: string | null): string | null {
  if (!value) return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 255);
  return cleaned || null;
}

/** POST /api/v1/enquiries – create a Contact Us enquiry. */
export const POST = withApiHandler("enquiries.create", async (request, { requestId, log }) => {
  const env = getEnv();

  // Cheap checks first.
  assertAllowedOrigin(request.headers);
  const idempotencyKey = readIdempotencyKey(request.headers);

  // Per-IP rate limit BEFORE reading/validating the body.
  const clientIp = getClientIp(request.headers, env.CLIENT_IP_HEADER, env.TRUSTED_PROXY_HOPS);
  let ipHash: string | null = null;
  if (clientIp) {
    ipHash = hashIdentifier("ip", clientIp);
    await enforceIpRateLimit(ipHash);
  } else {
    log.warn("client IP unavailable: skipping IP rate limit (check CLIENT_IP_HEADER / TRUSTED_PROXY_HOPS)");
  }

  const body = await readJsonBody(request, ENQUIRY_LIMITS.maxBodyBytes);

  const outcome = await enquiryService.submit(body, {
    idempotencyKey,
    ipHash,
    userAgent: sanitizeUserAgent(request.headers.get("user-agent")),
    log,
  });

  if (outcome.kind === "honeypot") {
    // Look successful to the bot, but store nothing.
    const fake: EnquiryCreatedData = {
      submittedAt: new Date().toISOString(),
      message: SUCCESS_MESSAGE,
    };
    return jsonSuccess(fake, requestId, { status: 201 });
  }

  const data: EnquiryCreatedData = {
    submittedAt: outcome.receipt.submittedAt.toISOString(),
    message: SUCCESS_MESSAGE,
  };

  return outcome.kind === "replayed"
    ? jsonSuccess(data, requestId, { status: 200, headers: { "Idempotent-Replayed": "true" } })
    : jsonSuccess(data, requestId, { status: 201 });
});
