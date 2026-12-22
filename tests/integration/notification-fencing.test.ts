import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("notificationRepository attempt fencing (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let enquiryRepository: typeof import("@/server/modules/enquiries/enquiry.repository").enquiryRepository;
  let notificationRepository: typeof import("@/server/notifications/notification.repository").notificationRepository;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    if (process.env.DATABASE_URL !== safeUrl) {
      throw new Error("DATABASE_URL must match validated TEST_DATABASE_URL before initializing Prisma");
    }
    ({ prisma } = await import("@/server/db/prisma"));
    ({ enquiryRepository } = await import("@/server/modules/enquiries/enquiry.repository"));
    ({ notificationRepository } = await import("@/server/notifications/notification.repository"));
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdIds.length > 0) {
      await prisma.enquiry.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  });

  it("uses an explicitly validated disposable TEST_DATABASE_URL and rejects non-test DB names or remote hosts", () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    expect(safeUrl).toBe(testUrl);
    expect(() => assertSafeTestDatabaseUrl("postgresql://user:pass@localhost:5432/salem_bouncers")).toThrow();
    expect(() => assertSafeTestDatabaseUrl("postgresql://user:pass@localhost:5432/salem_bouncers_prod")).toThrow();
    expect(() => assertSafeTestDatabaseUrl("postgresql://user:pass@remote-db.example.com:5432/salem_bouncers_test")).toThrow();
  });

  it("prevents a stale worker attempt from overwriting a newer PROCESSING attempt", async () => {
    const receipt = await enquiryRepository.create({
      fullName: "Fencing Test",
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543210",
      normalizedPhone: "+919876543210",
      email: null,
      message: null,
      consentVersion: "v1",
      idempotencyKey: `fence-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      requestFingerprint: "a".repeat(64),
      ipHash: null,
      userAgent: null,
    });
    createdIds.push(receipt.id);

    const claim1 = await notificationRepository.claimNext({
      enquiryId: receipt.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(claim1).toEqual({ id: receipt.id, attempt: 1 });

    // Simulate lease expiry and second worker claiming attempt 2
    await prisma.enquiry.update({
      where: { id: receipt.id },
      data: { notificationLockedUntil: new Date(Date.now() - 1000) },
    });

    const claim2 = await notificationRepository.claimNext({
      enquiryId: receipt.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(claim2).toEqual({ id: receipt.id, attempt: 2 });

    // Stale attempt 1 cannot markSent or markFailed
    const staleSent = await notificationRepository.markSent(receipt.id, 1, "stale-msg");
    expect(staleSent).toBe(false);

    const staleFailed = await notificationRepository.markFailed({
      id: receipt.id,
      attempt: 1,
      maxAttempts: 5,
      retryDelaySeconds: 60,
      error: "stale error",
    });
    expect(staleFailed).toBe("STALE");

    // Current attempt 2 succeeds
    const currentSent = await notificationRepository.markSent(receipt.id, 2, "live-msg");
    expect(currentSent).toBe(true);
  });
});
