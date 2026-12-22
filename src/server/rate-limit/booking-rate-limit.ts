import { getEnv } from "@/server/config/env";
import { hmacHex } from "@/server/lib/crypto";
import { rateLimited } from "@/server/lib/errors";
import { consumeRateLimit } from "./rate-limiter";

export function hashBookingIdentifier(kind: "ip" | "phone" | "track_ref", value: string): string {
  return hmacHex(getEnv().RATE_LIMIT_HASH_SECRET, `booking:${kind}:${value}`);
}

export async function enforceBookingIpRateLimit(ipHash: string): Promise<void> {
  const env = getEnv();
  const rules = [
    { key: `rl:bkg:ip:s:${ipHash}`, limit: env.RATE_LIMIT_IP_MAX, windowSeconds: env.RATE_LIMIT_IP_WINDOW_SECONDS },
    { key: `rl:bkg:ip:d:${ipHash}`, limit: env.RATE_LIMIT_IP_DAILY_MAX, windowSeconds: 86_400 },
  ];
  for (const rule of rules) {
    const decision = await consumeRateLimit(rule);
    if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
  }
}

export async function enforceBookingPhoneRateLimit(phoneHash: string): Promise<void> {
  const env = getEnv();
  const decision = await consumeRateLimit({
    key: `rl:bkg:ph:${phoneHash}`,
    limit: env.RATE_LIMIT_PHONE_MAX,
    windowSeconds: env.RATE_LIMIT_PHONE_WINDOW_SECONDS,
  });
  if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
}

/**
 * Protects POST /api/v1/bookings/track against reference-number enumeration.
 * Limits both per-IP attempts and per-reference attempts.
 */
export async function enforceBookingTrackRateLimit(
  ipHash: string | null,
  referenceNumber: string,
): Promise<void> {
  const refHash = hashBookingIdentifier("track_ref", referenceNumber);
  const resolvedIpHash = ipHash ?? hashBookingIdentifier("ip", "unknown");
  const rules = [
    { key: `rl:bkg:trk:ip:${resolvedIpHash}`, limit: 15, windowSeconds: 600 },
    { key: `rl:bkg:trk:ref:${refHash}`, limit: 8, windowSeconds: 600 },
  ];

  for (const rule of rules) {
    const decision = await consumeRateLimit(rule);
    if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
  }
}
