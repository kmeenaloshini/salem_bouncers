import { getEnv } from "@/server/config/env";
import { hmacHex } from "@/server/lib/crypto";
import { rateLimited } from "@/server/lib/errors";
import { consumeRateLimit } from "./rate-limiter";

const LOGIN_WINDOW_SECONDS = 900; // 15 minutes
const LOGIN_IP_MAX_ATTEMPTS = 20;
const LOGIN_ACCOUNT_MAX_ATTEMPTS = 10;
const LOGIN_IP_ACCOUNT_MAX_ATTEMPTS = 8;

/** Keyed hash so raw client IPs and admin emails are never stored in RateLimitBucket. */
export function hashAuthIdentifier(kind: "ip" | "email", value: string): string {
  return hmacHex(getEnv().RATE_LIMIT_HASH_SECRET, `auth:${kind}:${value}`);
}

/** Per-IP login throttle executed before body parsing/scrypt hashing. */
export async function enforceLoginIpRateLimit(ipHash: string): Promise<void> {
  const decision = await consumeRateLimit({
    key: `rl:auth:ip:${ipHash}`,
    limit: LOGIN_IP_MAX_ATTEMPTS,
    windowSeconds: LOGIN_WINDOW_SECONDS,
  });
  if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
}

/** Per-normalized-email (and IP+email) login throttle executed after email validation. */
export async function enforceLoginAccountRateLimit(
  emailHash: string,
  ipHash: string | null,
): Promise<void> {
  const rules = [
    {
      key: `rl:auth:acct:${emailHash}`,
      limit: LOGIN_ACCOUNT_MAX_ATTEMPTS,
      windowSeconds: LOGIN_WINDOW_SECONDS,
    },
  ];

  if (ipHash) {
    rules.push({
      key: `rl:auth:ipacct:${ipHash.slice(0, 32)}:${emailHash.slice(0, 32)}`,
      limit: LOGIN_IP_ACCOUNT_MAX_ATTEMPTS,
      windowSeconds: LOGIN_WINDOW_SECONDS,
    });
  }

  for (const rule of rules) {
    const decision = await consumeRateLimit(rule);
    if (!decision.allowed) throw rateLimited(decision.retryAfterSeconds);
  }
}
