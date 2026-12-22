import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("admin booking management repository (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;

  const prefix = `admbk${Date.now()}`;
  const serviceSlug = `${prefix}-svc`;
  let serviceId = "";
  let staffId = "";
  let pkgId = "";
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));

    const svc = await prisma.service.create({
      data: {
        slug: serviceSlug,
        name: "Admin Test VIP Security",
        icon: "🛡️",
        description: "Integration test service",
        sortOrder: 99,
      },
    });
    serviceId = svc.id;

    const st = await prisma.staffProfile.create({
      data: {
        code: `${prefix}-st-1`,
        displayName: "Admin Test Bouncer",
        serviceCategory: "VIP Security",
        gender: "Male",
        heightCm: 185,
        weightKg: 88,
        experienceYears: 6,
        specialization: "VIP Close Protection",
        languages: "Tamil, English",
        location: "Salem",
        consultancyPriceInr: 4500,
        isActive: true,
        isAvailableForConsultancy: true,
      },
    });
    staffId = st.id;

    const pkg = await prisma.servicePackage.create({
      data: {
        code: `${prefix}-pkg-1`,
        name: "Admin Test Gold Package",
        description: "Test package",
        priceInr: 18000,
        includedStaffCount: 4,
        durationLabel: "6 hours",
        isActive: true,
        sortOrder: 99,
      },
    });
    pkgId = pkg.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (pkgId) await prisma.servicePackage.deleteMany({ where: { id: pkgId } });
    if (staffId) await prisma.staffProfile.deleteMany({ where: { id: staffId } });
    if (serviceId) await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.$disconnect();
  });

  it("lists, searches, filters, updates status, saves quotation, and resets notification safely", async () => {
    const booking1 = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Ravi`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543210",
      normalizedPhone: "+919876543210",
      email: `${prefix}-ravi@example.com`,
      eventType: "Corporate Event",
      eventDate: new Date("2027-01-15T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "6 hours",
      venue: "Salem Convention Hall",
      staffCount: 2,
      notes: "Stage perimeter",
      idempotencyKey: `${prefix}-idem-1`,
      requestFingerprint: "a".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [serviceSlug],
      selectedStaffIds: [staffId],
      selectedPackages: [],
    });
    createdBookingIds.push(booking1.id);

    const booking2 = await bookingRepository.create({
      bookingModel: "PACKAGE",
      fullName: `${prefix} Meena`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876501234",
      normalizedPhone: "+919876501234",
      email: `${prefix}-meena@example.com`,
      eventType: "Wedding",
      eventDate: new Date("2027-01-20T00:00:00.000Z"),
      endDate: null,
      startTime: "09:00",
      durationLabel: "6 hours",
      venue: "Salem Palace",
      staffCount: 4,
      notes: null,
      idempotencyKey: `${prefix}-idem-2`,
      requestFingerprint: "b".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [serviceSlug],
      selectedStaffIds: [],
      selectedPackages: [{ packageId: pkgId, quantity: 1 }],
    });
    createdBookingIds.push(booking2.id);

    // Search & filter
    const listResult = await bookingRepository.listForAdmin({
      q: prefix,
      bookingModel: "CONSULTANCY",
      page: 1,
      pageSize: 10,
    });
    expect(listResult.items.some((b) => b.id === booking1.id)).toBe(true);
    expect(listResult.items.some((b) => b.id === booking2.id)).toBe(false);
    expect(listResult.totalCount).toBeGreaterThanOrEqual(2);
    expect(listResult.pendingCount).toBeGreaterThanOrEqual(2);

    // Detail view
    const detail = await bookingRepository.findByIdForAdmin(booking1.id);
    expect(detail).not.toBeNull();
    expect(detail?.staffSelections).toHaveLength(1);
    expect(detail?.services).toHaveLength(1);
    expect(detail?.statusHistory).toHaveLength(1);

    // Consultancy custom quotation edit -> saves snapshot & notes WITHOUT changing status or creating BookingStatusHistory
    const quoted = await bookingRepository.updateQuotationForAdmin({
      id: booking1.id,
      input: {
        mode: "CUSTOM",
        quotedAmountInr: 12000,
        quotationNotes: "Includes 2 senior bouncers",
      },
    });
    expect(quoted?.status).toBe("PENDING");
    expect(quoted?.quotedAmountInr).toBe(12000);
    expect(quoted?.quotationNotes).toBe("Includes 2 senior bouncers");
    expect(quoted?.quotationSnapshot).toMatchObject({
      mode: "CUSTOM",
      quotedAmountInr: 12000,
      conditions: "Includes 2 senior bouncers",
    });
    expect(quoted?.statusHistory).toHaveLength(1);

    // Package booking: select existing catalogue package with booking-specific adjustment
    const pkgBeforeCount = await prisma.servicePackage.count();
    const pkgQuoted = await bookingRepository.updateQuotationForAdmin({
      id: booking2.id,
      input: {
        mode: "EXISTING_PACKAGE",
        packageId: pkgId,
        quotedAmountInr: 16500,
        quotationNotes: "Booking-specific festival adjustment",
      },
    });
    expect(pkgQuoted?.status).toBe("PENDING");
    expect(pkgQuoted?.quotedAmountInr).toBe(16500);
    expect(pkgQuoted?.quotationSnapshot).toMatchObject({
      mode: "EXISTING_PACKAGE",
      packageId: pkgId,
      packageName: "Admin Test Gold Package",
      quotedAmountInr: 16500,
      conditions: "Booking-specific festival adjustment",
    });
    // Original catalogue package price must remain unchanged
    const catalogPkg = await prisma.servicePackage.findUnique({ where: { id: pkgId } });
    expect(catalogPkg?.priceInr).toBe(18000);

    // Later catalogue edit must NOT mutate already-prepared booking quotationSnapshot
    await prisma.servicePackage.update({
      where: { id: pkgId },
      data: { name: "Renamed Package", priceInr: 25000 },
    });
    const reFetchedPkgBooking = await bookingRepository.findByIdForAdmin(booking2.id);
    expect(reFetchedPkgBooking?.quotationSnapshot).toMatchObject({
      packageName: "Admin Test Gold Package",
      quotedAmountInr: 16500,
    });

    // Custom quotation on a PACKAGE booking must NOT create a new public package
    const customPkgQuote = await bookingRepository.updateQuotationForAdmin({
      id: booking2.id,
      input: {
        mode: "CUSTOM",
        quotedAmountInr: 21000,
        serviceDetails: "Custom VIP + Gate Control",
        staffDetails: "5 bouncers",
        includedStaffCount: 5,
        durationLabel: "8 hours",
        quotationNotes: "Custom terms",
      },
    });
    expect(customPkgQuote?.quotationSnapshot).toMatchObject({
      mode: "CUSTOM",
      serviceDetails: "Custom VIP + Gate Control",
      staffDetails: "5 bouncers",
      includedStaffCount: 5,
      durationLabel: "8 hours",
      quotedAmountInr: 21000,
    });
    expect(await prisma.servicePackage.count()).toBe(pkgBeforeCount);

    // Public catalog & tracking APIs must never expose internal salary/commission or quotationSnapshot
    const publicCatalog = await bookingRepository.getCatalog();
    for (const s of publicCatalog.staff) {
      expect(s).not.toHaveProperty("internalSalaryInr");
      expect(s).not.toHaveProperty("commissionPercentOverride");
    }

    // Explicit "Mark as Quotation Shared" -> transitions PENDING -> QUOTATION_SHARED + history record
    const shared = await bookingRepository.updateStatusForAdmin({
      id: booking1.id,
      toStatus: "QUOTATION_SHARED",
      note: "Quotation shared with customer via WhatsApp.",
      changedBy: "admin:test-admin",
    });
    expect(shared?.status).toBe("QUOTATION_SHARED");
    expect(shared?.statusHistory).toHaveLength(2);
    expect(shared?.statusHistory[1].changedBy).toBe("admin:test-admin");

    // Manual status transition -> CONFIRMED
    const confirmed = await bookingRepository.updateStatusForAdmin({
      id: booking1.id,
      toStatus: "CONFIRMED",
      note: "Customer confirmed via WhatsApp",
      changedBy: "admin:test-admin",
    });
    expect(confirmed?.status).toBe("CONFIRMED");
    expect(confirmed?.statusHistory).toHaveLength(3);

    // Invalid status transition -> CONFIRMED to PENDING should fail
    await expect(
      bookingRepository.updateStatusForAdmin({
        id: booking1.id,
        toStatus: "PENDING",
        changedBy: "admin:test-admin",
      }),
    ).rejects.toThrowError(AppError);

    // Duplicate resend prevention -> SENT notification must be rejected
    await prisma.booking.update({
      where: { id: booking1.id },
      data: { notificationStatus: "SENT" },
    });
    await expect(
      bookingRepository.resendNotificationForAdmin({ id: booking1.id }),
    ).rejects.toThrowError(AppError);

    // Simulate FAILED notification and test resend reset (no non-transition statusHistory)
    await prisma.booking.update({
      where: { id: booking1.id },
      data: {
        notificationStatus: "FAILED",
        notificationLastError: "Temporary SMTP error",
      },
    });
    const resetResult = await bookingRepository.resendNotificationForAdmin({
      id: booking1.id,
    });
    expect(resetResult?.notificationStatus).toBe("PENDING");
    expect(resetResult?.notificationLastError).toBeNull();
    expect(resetResult?.statusHistory).toHaveLength(3);

    // Customer tracking should not leak internal quotation or changedBy fields
    const tracking = await bookingRepository.findForTracking(
      booking1.referenceNumber,
      `${prefix}-ravi@example.com`,
    );
    expect(tracking).not.toBeNull();
    expect(tracking).not.toHaveProperty("quotedAmountInr");
    expect(tracking).not.toHaveProperty("quotationNotes");
    expect(tracking?.statusHistory[0]).not.toHaveProperty("changedBy");

    // Cancelled booking succeeds without requiring a reason, and rejects quotation updates
    const cancelled = await bookingRepository.updateStatusForAdmin({
      id: booking2.id,
      toStatus: "CANCELLED",
      changedBy: "admin:test-admin",
    });
    expect(cancelled?.status).toBe("CANCELLED");
    expect(cancelled?.statusHistory[1].note).toBeNull();

    await expect(
      bookingRepository.updateQuotationForAdmin({
        id: booking2.id,
        input: { mode: "CUSTOM", quotedAmountInr: 18000 },
      }),
    ).rejects.toThrowError(AppError);
  });
});
