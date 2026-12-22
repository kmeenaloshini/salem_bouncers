import { getEnv } from "@/server/config/env";
import { hmacHex } from "@/server/lib/crypto";
import { rateLimited } from "@/server/lib/errors";
import { consumeRateLimit } from "./rate-limiter";

/** Keyed hash so raw IPs / phone numbers are never stored in the rate-limit table. */
export function hashIdentifier(kind: "ip" | "phone", value: string): string {
  return hmacHex(getEnv().RATE_LIMIT_HASH_SECRET, `${kind}:${value}`);
}

/**
 * Per-IP limits (a short burst window and a daily cap). Runs BEFORE the body is parsed,
 * so abusive clients are rejected cheaply.
 */
export async function enforceIpRateLimit(ipHash: string): Promise<void> {
  const env = getEnv();
  const rules = [
    { key: `rl:enq:ip:s:${ipHash}`, limit: env.RATE_LIMIT_IP_MAX, windowSeconds: env.RATE_LIMIT_IP_WINDOW_SECONDS },
    { key: `rl:enq:ip:d:${ipHash}`, limit: env.RATE_LIMIT_IP_DAILY_MAX, windowSeconds: 86_400 },
  ];

  for (const rule of rules) {
    const decision = await consumeRateLimit(rule);
    if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
  }
}

/**
 * Per-phone-number limit: stops one number from being flooded with enquiries from many IPs,
 * while a customer can still send a genuine new enquiry later (the window expires).
 */
export async function enforcePhoneRateLimit(phoneHash: string): Promise<void> {
  const env = getEnv();
  const decision = await consumeRateLimit({
    key: `rl:enq:ph:${phoneHash}`,
    limit: env.RATE_LIMIT_PHONE_MAX,
    windowSeconds: env.RATE_LIMIT_PHONE_WINDOW_SECONDS,
  });
  if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
}
