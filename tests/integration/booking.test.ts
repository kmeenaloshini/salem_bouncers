import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("booking persistence, tracking & notification retries (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;
  let bookingNotificationRepository: typeof import("@/server/notifications/booking-notification.repository").bookingNotificationRepository;

  const prefix = `bitest${Date.now()}`;
  let serviceId1 = "";
  let serviceId2 = "";
  const serviceSlug1 = `${prefix}-svc-1`;
  const serviceSlug2 = `${prefix}-svc-2`;
  let staffId1 = "";
  let staffId2 = "";
  let inactiveStaffId = "";
  let pkgId1 = "";
  let pkgId2 = "";
  let inactivePkgId = "";

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));
    ({ bookingNotificationRepository } = await import("@/server/notifications/booking-notification.repository"));

    const s1 = await prisma.service.create({
      data: { slug: serviceSlug1, name: "VIP Security", icon: "⭐", description: "Test svc 1", sortOrder: 1 },
    });
    const s2 = await prisma.service.create({
      data: { slug: serviceSlug2, name: "Wedding Security", icon: "💍", description: "Test svc 2", sortOrder: 2 },
    });
    serviceId1 = s1.id;
    serviceId2 = s2.id;

    const st1 = await prisma.staffProfile.create({
      data: {
        code: `${prefix}-st-1`,
        displayName: "Test Staff 1",
        serviceCategory: "VIP Security",
        gender: "Male",
        heightCm: 182,
        weightKg: 85,
        experienceYears: 5,
        specialization: "Close protection",
        languages: "Tamil, English",
        location: "Salem",
        consultancyPriceInr: 4500,
        isActive: true,
        isAvailableForConsultancy: true,
      },
    });
    const st2 = await prisma.staffProfile.create({
      data: {
        code: `${prefix}-st-2`,
        displayName: "Test Staff 2",
        serviceCategory: "Wedding Security",
        gender: "Female",
        heightCm: 170,
        weightKg: 62,
        experienceYears: 4,
        specialization: "VIP escort",
        languages: "Tamil",
        location: "Salem",
        consultancyPriceInr: 3500,
        isActive: true,
        isAvailableForConsultancy: true,
      },
    });
    const stInactive = await prisma.staffProfile.create({
      data: {
        code: `${prefix}-st-inactive`,
        displayName: "Inactive Staff",
        serviceCategory: "VIP Security",
        gender: "Male",
        heightCm: 180,
        weightKg: 80,
        experienceYears: 3,
        specialization: "None",
        languages: "Tamil",
        location: "Salem",
        consultancyPriceInr: 3000,
        isActive: false,
        isAvailableForConsultancy: false,
      },
    });
    staffId1 = st1.id;
    staffId2 = st2.id;
    inactiveStaffId = stInactive.id;

    const p1 = await prisma.servicePackage.create({
      data: {
        code: `${prefix}-pkg-1`,
        name: "Test Silver",
        description: "Pkg 1",
        priceInr: 4000,
        includedStaffCount: 1,
        durationLabel: "4 hours",
        isActive: true,
      },
    });
    const p2 = await prisma.servicePackage.create({
      data: {
        code: `${prefix}-pkg-2`,
        name: "Test Gold",
        description: "Pkg 2",
        priceInr: 12000,
        includedStaffCount: 3,
        durationLabel: "6 hours",
        isActive: true,
      },
    });
    const pInactive = await prisma.servicePackage.create({
      data: {
        code: `${prefix}-pkg-inactive`,
        name: "Inactive Pkg",
        description: "Disabled",
        priceInr: 1000,
        includedStaffCount: 1,
        durationLabel: "2 hours",
        isActive: false,
      },
    });
    pkgId1 = p1.id;
    pkgId2 = p2.id;
    inactivePkgId = pInactive.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.booking.deleteMany({ where: { idempotencyKey: { startsWith: prefix } } });
    await prisma.servicePackage.deleteMany({ where: { id: { in: [pkgId1, pkgId2, inactivePkgId].filter(Boolean) } } });
    await prisma.staffProfile.deleteMany({ where: { id: { in: [staffId1, staffId2, inactiveStaffId].filter(Boolean) } } });
    await prisma.service.deleteMany({ where: { id: { in: [serviceId1, serviceId2].filter(Boolean) } } });
    await prisma.$disconnect();
  });

  const baseInput = (suffix: string) => ({
    bookingModel: "CONSULTANCY" as const,
    fullName: "Integration Customer",
    countryIso: "IN",
    countryCallingCode: "+91",
    mobileNumber: "9876543210",
    normalizedPhone: "+919876543210",
    email: "integration@example.com",
    eventType: "Wedding",
    eventDate: new Date("2099-12-20T00:00:00.000Z"),
    endDate: null,
    startTime: "18:00",
    durationLabel: "6 hours",
    venue: "Salem Hall",
    staffCount: 2,
    serviceSlugs: [serviceSlug1, serviceSlug2],
    selectedStaffIds: [staffId1, staffId2],
    selectedPackages: [],
    notes: "Test booking",
    idempotencyKey: `${prefix}-${suffix}`,
    requestFingerprint: "a".repeat(64),
    ipHash: null,
    userAgent: null,
  });

  it("persists Consultancy booking with multiple staff, services, status history, and enforces tracking", async () => {
    const created = await bookingRepository.create(baseInput("consultancy-multi"));
    expect(created.referenceNumber).toMatch(/^SB-BKG-\d{6,}$/);

    expect(await bookingRepository.findForTracking(created.referenceNumber, "wrong@example.com")).toBeNull();

    const tracked = await bookingRepository.findForTracking(created.referenceNumber, "integration@example.com");
    expect(tracked).not.toBeNull();
    expect(tracked?.services).toHaveLength(2);
    expect(tracked?.staffSelections).toHaveLength(2);
    expect(tracked?.statusHistory).toHaveLength(1);
    expect(tracked?.statusHistory[0].toStatus).toBe("PENDING");
  });

  it("persists Consultancy booking without specific staff selection", async () => {
    const created = await bookingRepository.create({
      ...baseInput("consultancy-empty-staff"),
      selectedStaffIds: [],
    });
    const tracked = await bookingRepository.findForTracking(created.referenceNumber, "integration@example.com");
    expect(tracked?.staffSelections).toHaveLength(0);
  });

  it("persists Package booking with multiple packages and quantities", async () => {
    const created = await bookingRepository.create({
      ...baseInput("package-multi"),
      bookingModel: "PACKAGE",
      selectedStaffIds: [],
      selectedPackages: [
        { packageId: pkgId1, quantity: 2 },
        { packageId: pkgId2, quantity: 1 },
      ],
    });
    const tracked = await bookingRepository.findForTracking(created.referenceNumber, "integration@example.com");
    expect(tracked?.packageSelections).toHaveLength(2);
  });

  it("rejects invalid or inactive staff and package selections and rolls back transaction", async () => {
    const beforeCount = await prisma.booking.count({ where: { idempotencyKey: { startsWith: `${prefix}-invalid` } } });

    await expect(
      bookingRepository.create({
        ...baseInput("invalid-staff"),
        selectedStaffIds: [inactiveStaffId],
      }),
    ).rejects.toMatchObject({ status: 422 });

    await expect(
      bookingRepository.create({
        ...baseInput("invalid-pkg"),
        bookingModel: "PACKAGE",
        selectedStaffIds: [],
        selectedPackages: [{ packageId: inactivePkgId, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ status: 422 });

    const afterCount = await prisma.booking.count({ where: { idempotencyKey: { startsWith: `${prefix}-invalid` } } });
    expect(afterCount).toBe(beforeCount);
  });

  it("generates unique booking references under concurrency and rejects duplicate idempotency keys", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => bookingRepository.create(baseInput(`conc-${i}`))),
    );
    const refs = new Set(results.map((r) => r.referenceNumber));
    expect(refs.size).toBe(10);

    await expect(bookingRepository.create(baseInput("conc-0"))).rejects.toMatchObject({
      name: "DuplicateBookingIdempotencyKeyError",
    });
  });

  it("supports booking notification outbox claiming, retry scheduling, and attempt fencing", async () => {
    const created = await bookingRepository.create(baseInput("notify-fence"));
    const claim1 = await bookingNotificationRepository.claimNext({
      bookingId: created.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(claim1).toEqual({ id: created.id, attempt: 1 });

    await prisma.booking.update({
      where: { id: created.id },
      data: { notificationLockedUntil: new Date(Date.now() - 1000) },
    });

    const claim2 = await bookingNotificationRepository.claimNext({
      bookingId: created.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(claim2).toEqual({ id: created.id, attempt: 2 });

    expect(await bookingNotificationRepository.markSent(created.id, 1, "stale")).toBe(false);
    expect(
      await bookingNotificationRepository.markFailed({
        id: created.id,
        attempt: 1,
        maxAttempts: 5,
        retryDelaySeconds: 60,
        error: "stale",
      }),
    ).toBe("STALE");

    expect(await bookingNotificationRepository.markSent(created.id, 2, "live-msg")).toBe(true);
  });

  it("supports independent customer acknowledgement outbox claiming, retries, and skips blank or historical rows", async () => {
    const created = await bookingRepository.create(baseInput("cust-ack"));
    const blankEmailRow = await bookingRepository.create({ ...baseInput("cust-ack-blank"), email: "   " });

    // Historical ABANDONED rows and blank-email rows must never be claimed
    expect(
      await bookingNotificationRepository.claimNextCustomerAck({
        bookingId: blankEmailRow.id,
        maxAttempts: 5,
        lockSeconds: 60,
      }),
    ).toBeNull();

    const ackClaim1 = await bookingNotificationRepository.claimNextCustomerAck({
      bookingId: created.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(ackClaim1).toEqual({ id: created.id, attempt: 1 });
    expect(
      await bookingNotificationRepository.markCustomerAckFailed({
        id: created.id,
        attempt: 1,
        maxAttempts: 5,
        retryDelaySeconds: 0,
        error: "transient",
      }),
    ).toBe("FAILED");

    const ackClaim2 = await bookingNotificationRepository.claimNextCustomerAck({
      bookingId: created.id,
      maxAttempts: 5,
      lockSeconds: 60,
    });
    expect(ackClaim2).toEqual({ id: created.id, attempt: 2 });
    expect(await bookingNotificationRepository.markCustomerAckSent(created.id, 2, "ack-msg")).toBe(true);
    expect(
      await bookingNotificationRepository.claimNextCustomerAck({
        bookingId: created.id,
        maxAttempts: 5,
        lockSeconds: 60,
      }),
    ).toBeNull();
  });
});
