import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

/**
 * Fixed-window rate limiter stored in PostgreSQL, so every server instance / serverless
 * invocation shares the same counters. The increment is ONE atomic INSERT ... ON CONFLICT
 * statement, so concurrent requests cannot both slip under the limit. All time comparisons use
 * the database clock, so instances with different system clocks stay consistent.
 */

export interface RateLimitRule {
  /** Full bucket key, e.g. "rl:enquiry:ip:short:<hash>". Max 128 characters. */
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export async function consumeRateLimit(rule: RateLimitRule): Promise<RateLimitDecision> {
  const rows = await prisma.$queryRaw<{ count: number; retryAfter: number }[]>(Prisma.sql`
    INSERT INTO "RateLimitBucket" ("key", "count", "windowStart", "expiresAt")
    VALUES (${rule.key}, 1, now(), now() + (${rule.windowSeconds}::int * interval '1 second'))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."expiresAt" <= now() THEN 1
        ELSE "RateLimitBucket"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimitBucket"."expiresAt" <= now() THEN now()
        ELSE "RateLimitBucket"."windowStart"
      END,
      "expiresAt" = CASE
        WHEN "RateLimitBucket"."expiresAt" <= now() THEN now() + (${rule.windowSeconds}::int * interval '1 second')
        ELSE "RateLimitBucket"."expiresAt"
      END
    RETURNING
      "count"::int AS "count",
      GREATEST(CEIL(EXTRACT(EPOCH FROM ("expiresAt" - now()))), 1)::int AS "retryAfter"
  `);

  const row = rows[0];
  return {
    allowed: row.count <= rule.limit,
    count: row.count,
    limit: rule.limit,
    retryAfterSeconds: row.retryAfter,
  };
}

/** Housekeeping: remove buckets whose window has ended. Returns how many were deleted. */
export async function deleteExpiredBuckets(): Promise<number> {
  return prisma.$executeRaw`DELETE FROM "RateLimitBucket" WHERE "expiresAt" < now() - interval '1 hour'`;
}
