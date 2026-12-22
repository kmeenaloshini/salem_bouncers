import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

/**
 * Requires a THROW-AWAY PostgreSQL database that already has the migrations applied:
 *   TEST_DATABASE_URL=postgresql://... npm run test:integration
 * Never point this at production.
 */
const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("database behaviour", () => {
  let repo: typeof import("@/server/modules/enquiries/enquiry.repository").enquiryRepository;
  let limiter: typeof import("@/server/rate-limit/rate-limiter");
  let outbox: typeof import("@/server/notifications/notification.repository").notificationRepository;
  let prisma: typeof import("@/server/db/prisma").prisma;
  const prefix = `itest${Date.now()}`;

  const record = (n: number) => ({
    fullName: "Integration Test",
    countryIso: "IN",
    countryCallingCode: "+91",
    mobileNumber: "9876543210",
    normalizedPhone: "+919876543210",
    email: null,
    message: null,
    consentVersion: "test",
    idempotencyKey: `${prefix}-${String(n).padStart(4, "0")}-padding`,
    requestFingerprint: "a".repeat(64),
    ipHash: null,
    userAgent: null,
  });

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    if (process.env.DATABASE_URL !== safeUrl) {
      throw new Error("DATABASE_URL must match validated TEST_DATABASE_URL before initializing Prisma");
    }
    ({ prisma } = await import("@/server/db/prisma"));
    ({ enquiryRepository: repo } = await import("@/server/modules/enquiries/enquiry.repository"));
    ({ notificationRepository: outbox } = await import("@/server/notifications/notification.repository"));
    limiter = await import("@/server/rate-limit/rate-limiter");
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.enquiry.deleteMany({ where: { idempotencyKey: { startsWith: prefix } } });
    await prisma.rateLimitBucket.deleteMany({ where: { key: { startsWith: `rl:itest:${prefix}` } } });
    await prisma.$disconnect();
  });

  it("gives every concurrent enquiry a unique reference number", async () => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => repo.create(record(i))));
    const refs = new Set(results.map((r) => r.referenceNumber));
    expect(refs.size).toBe(25);
    for (const ref of refs) expect(ref).toMatch(/^SB-ENQ-\d{6,}$/);
  });

  it("rejects a duplicate idempotency key", async () => {
    await repo.create(record(100));
    await expect(repo.create(record(100))).rejects.toMatchObject({ name: "DuplicateIdempotencyKeyError" });
  });

  it("rate limiter admits exactly `limit` concurrent requests", async () => {
    const rule = { key: `rl:itest:${prefix}:a`, limit: 3, windowSeconds: 60 };
    const decisions = await Promise.all(Array.from({ length: 10 }, () => limiter.consumeRateLimit(rule)));
    expect(decisions.filter((d) => d.allowed)).toHaveLength(3);
    expect(decisions.find((d) => !d.allowed)?.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("lets only one worker claim a pending notification", async () => {
    const created = await repo.create(record(200));
    const claims = await Promise.all(
      Array.from({ length: 6 }, () =>
        outbox.claimNext({ enquiryId: created.id, maxAttempts: 5, lockSeconds: 60 }),
      ),
    );
    expect(claims.filter(Boolean)).toHaveLength(1);

    const failed = await outbox.markFailed({
      id: created.id,
      attempt: 1,
      maxAttempts: 5,
      retryDelaySeconds: 3600,
      error: "test failure",
    });
    expect(failed).toBe("FAILED");

    // Not due for an hour, so it cannot be claimed again yet.
    expect(await outbox.claimNext({ enquiryId: created.id, maxAttempts: 5, lockSeconds: 60 })).toBeNull();
  });
});
