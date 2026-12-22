import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("Stage 5 finance, commissions, reversals & reports (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let financeRepository: typeof import("@/server/modules/finance/finance.repository").financeRepository;
  let financeAdminService: typeof import("@/server/modules/finance/finance.admin.service").financeAdminService;
  let reportsRepository: typeof import("@/server/modules/finance/reports.repository").reportsRepository;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;
  let staffRepository: typeof import("@/server/modules/staff/staff.repository").staffRepository;
  let logger: typeof import("@/server/lib/logger").logger;

  const prefix = `stg5${Date.now()}`;
  const createdServiceIds: string[] = [];
  const createdStaffIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdSettingIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ financeRepository } = await import("@/server/modules/finance/finance.repository"));
    ({ financeAdminService } = await import("@/server/modules/finance/finance.admin.service"));
    ({ reportsRepository } = await import("@/server/modules/finance/reports.repository"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));
    ({ staffRepository } = await import("@/server/modules/staff/staff.repository"));
    ({ logger } = await import("@/server/lib/logger"));
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdStaffIds.length > 0) {
      await prisma.commissionPayment.deleteMany({
        where: { commissionRecord: { staffProfileId: { in: createdStaffIds } } },
      });
      await prisma.commissionRecord.deleteMany({
        where: { staffProfileId: { in: createdStaffIds } },
      });
      await prisma.staffPayment.deleteMany({
        where: { staffProfileId: { in: createdStaffIds } },
      });
      await prisma.staffPaymentObligation.deleteMany({
        where: { staffProfileId: { in: createdStaffIds } },
      });
    }
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdStaffIds.length > 0) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdServiceIds.length > 0) {
      await prisma.service.deleteMany({ where: { id: { in: createdServiceIds } } });
    }
    if (createdSettingIds.length > 0) {
      await prisma.commissionSetting.deleteMany({ where: { id: { in: createdSettingIds } } });
    }
    await prisma.$disconnect();
  });

  it("enforces receivable rules, partial/concurrent receipts, staff obligations, immutable commissions, reversals & reports", async () => {
    const svc = await prisma.service.create({
      data: { slug: `${prefix}-vip`, name: "VIP Security", icon: "⭐", description: "VIP", sortOrder: 1 },
    });
    createdServiceIds.push(svc.id);

    const staffNoOverride = await staffRepository.createForAdmin({
      displayName: `${prefix} GlobalStaff`,
      code: `${prefix}-S1`,
      serviceCategory: "VIP Security",
      gender: "Male",
      heightCm: 184,
      weightKg: 86,
      experienceYears: 5,
      specialization: "VIP Escort",
      languages: "Tamil",
      location: "Salem",
      description: null,
      consultancyPriceInr: 4500,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 25000,
      commissionPercentOverride: null,
      serviceIds: [svc.id],
    });
    const staffWithOverride = await staffRepository.createForAdmin({
      displayName: `${prefix} OverrideStaff`,
      code: `${prefix}-S2`,
      serviceCategory: "VIP Security",
      gender: "Male",
      heightCm: 182,
      weightKg: 84,
      experienceYears: 6,
      specialization: "VIP Escort",
      languages: "Tamil",
      location: "Salem",
      description: null,
      consultancyPriceInr: 5000,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 30000,
      commissionPercentOverride: 10,
      serviceIds: [svc.id],
    });
    createdStaffIds.push(staffNoOverride.id, staffWithOverride.id);

    const booking = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Client`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543210",
      normalizedPhone: "+919876543210",
      email: `${prefix}@example.com`,
      eventType: "Corporate",
      eventDate: new Date("2027-07-10T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "6 hours",
      venue: "Salem Trade Centre",
      staffCount: 2,
      notes: null,
      idempotencyKey: `${prefix}-bk`,
      requestFingerprint: "a".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc.slug],
      selectedStaffIds: [],
      selectedPackages: [],
    });
    createdBookingIds.push(booking.id);

    // 1. Quotation alone is NOT an established receivable and NOT collected revenue
    await bookingRepository.updateQuotationForAdmin({
      id: booking.id,
      input: { mode: "CUSTOM", quotedAmountInr: 20000 },
    });

    const overviewBefore = await financeAdminService.getOverview({}, logger);
    const bkRowBefore = overviewBefore.bookings.find((b) => b.bookingId === booking.id)!;
    expect(bkRowBefore.quotedAmountInr).toBe(20000);
    expect(bkRowBefore.establishedReceivableInr).toBeNull();
    expect(bkRowBefore.outstandingInr).toBeNull();

    // Receipt rejected when receivable is not yet established
    await expect(
      financeRepository.recordCustomerReceipt({
        bookingId: booking.id,
        amountInr: 5000,
        paymentMethod: "UPI",
        paidAt: new Date("2027-07-01T12:00:00+05:30"),
        idempotencyKey: `${prefix}-r-fail`,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // 2. Establish receivable = ₹18,000; second establishment must be rejected (409) without overwriting!
    await financeRepository.establishBookingReceivable({
      bookingId: booking.id,
      establishedReceivableInr: 18000,
      notes: "Agreed final amount",
      adminId: "admin-1",
    });

    await expect(
      financeRepository.establishBookingReceivable({
        bookingId: booking.id,
        establishedReceivableInr: 25000,
        notes: "Should not overwrite",
        adminId: "admin-2",
      }),
    ).rejects.toThrowError(AppError);

    const unchangedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: { establishedReceivableInr: true, establishedReceivableNotes: true },
    });
    expect(unchangedBooking?.establishedReceivableInr).toBe(18000);
    expect(unchangedBooking?.establishedReceivableNotes).toBe("Agreed final amount");

    // Concurrent receivable establishment on a second booking allows strictly one to succeed
    const bookingConc = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Client Concurrent`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543211",
      normalizedPhone: "+919876543211",
      email: `${prefix}-conc@example.com`,
      eventType: "Wedding",
      eventDate: new Date("2027-07-12T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
      venue: "Salem Hall",
      staffCount: 1,
      notes: null,
      idempotencyKey: `${prefix}-bk-conc`,
      requestFingerprint: "b".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc.slug],
      selectedStaffIds: [],
      selectedPackages: [],
    });
    createdBookingIds.push(bookingConc.id);

    const concEstablish = await Promise.allSettled([
      financeRepository.establishBookingReceivable({
        bookingId: bookingConc.id,
        establishedReceivableInr: 10000,
        adminId: "admin-1",
      }),
      financeRepository.establishBookingReceivable({
        bookingId: bookingConc.id,
        establishedReceivableInr: 12000,
        adminId: "admin-2",
      }),
    ]);
    expect(concEstablish.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(concEstablish.filter((r) => r.status === "rejected")).toHaveLength(1);

    // Legacy non-RECEIVED BookingPayment rows (PENDING, FAILED, CANCELLED) must NOT count as received
    await prisma.bookingPayment.createMany({
      data: [
        {
          bookingId: booking.id,
          amountInr: 2000,
          paymentMethod: "UPI",
          paymentStatus: "PENDING",
          paidAt: new Date("2027-07-01T10:00:00+05:30"),
        },
        {
          bookingId: booking.id,
          amountInr: 3000,
          paymentMethod: "CARD",
          paymentStatus: "FAILED",
          paidAt: new Date("2027-07-01T10:05:00+05:30"),
        },
        {
          bookingId: booking.id,
          amountInr: 4000,
          paymentMethod: "CASH",
          paymentStatus: "CANCELLED",
          paidAt: new Date("2027-07-01T10:10:00+05:30"),
        },
      ],
    });

    const r1 = await financeRepository.recordCustomerReceipt({
      bookingId: booking.id,
      amountInr: 10000,
      paymentMethod: "UPI",
      referenceCode: "UPI-1001",
      paidAt: new Date("2027-07-01T12:00:00+05:30"),
      idempotencyKey: `${prefix}-r1`,
      adminId: "admin-1",
    });
    expect(r1.deduplicated).toBe(false);

    const r1Retry = await financeRepository.recordCustomerReceipt({
      bookingId: booking.id,
      amountInr: 10000,
      paymentMethod: "UPI",
      referenceCode: "UPI-1001",
      paidAt: new Date("2027-07-01T12:00:00+05:30"),
      idempotencyKey: `${prefix}-r1`,
      adminId: "admin-1",
    });
    expect(r1Retry.deduplicated).toBe(true);
    expect(r1Retry.receipt.id).toBe(r1.receipt.id);

    // Remaining is ₹8,000 -> concurrent ₹6,000 + ₹6,000 must allow only ONE to succeed!
    const concurrentReceipts = await Promise.allSettled([
      financeRepository.recordCustomerReceipt({
        bookingId: booking.id,
        amountInr: 6000,
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-02T12:00:00+05:30"),
        idempotencyKey: `${prefix}-rc-1`,
        adminId: "admin-1",
      }),
      financeRepository.recordCustomerReceipt({
        bookingId: booking.id,
        amountInr: 6000,
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-02T12:00:00+05:30"),
        idempotencyKey: `${prefix}-rc-2`,
        adminId: "admin-1",
      }),
    ]);
    expect(concurrentReceipts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(concurrentReceipts.filter((r) => r.status === "rejected")).toHaveLength(1);

    // Reverse r1 (₹10,000) -> net received becomes ₹6,000, outstanding becomes ₹12,000; duplicate reversal rejected
    await financeRepository.reverseCustomerReceipt({
      receiptId: r1.receipt.id,
      reason: "Cheque bounced",
      adminId: "admin-1",
    });
    await expect(
      financeRepository.reverseCustomerReceipt({
        receiptId: r1.receipt.id,
        reason: "Duplicate attempt",
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // 3. Staff obligations, partial payments, overpayment prevention, reversal, and deactivated staff preservation
    const ob = await financeRepository.createStaffObligation({
      staffProfileId: staffNoOverride.id,
      bookingId: booking.id,
      amountInr: 4500,
      description: "Event shift fee",
      dueDate: null,
      adminId: "admin-1",
    });
    const sp1 = await financeRepository.recordStaffPayment({
      obligationId: ob.id,
      amountInr: 3000,
      paymentMethod: "BANK_TRANSFER",
      paidAt: new Date("2027-07-03T12:00:00+05:30"),
      idempotencyKey: `${prefix}-sp1`,
      adminId: "admin-1",
    });
    await expect(
      financeRepository.recordStaffPayment({
        obligationId: ob.id,
        amountInr: 2000, // exceeds remaining ₹1,500
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-03T12:00:00+05:30"),
        idempotencyKey: `${prefix}-sp-over`,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);
    await financeRepository.reverseStaffPayment({
      paymentId: sp1.payment.id,
      reason: "Wrong bank reference",
      adminId: "admin-1",
    });
    await staffRepository.setActiveForAdmin(staffNoOverride.id, false); // history preserved!

    // 4. Commissions: fails if no global or override rate, respects override, preserves historical rate on global change
    const existingGlobalCount = await prisma.commissionSetting.count();
    if (existingGlobalCount === 0) {
      await expect(
        financeRepository.createCommissionRecord({
          staffProfileId: staffNoOverride.id,
          bookingId: booking.id,
          earningBasisInr: 4500,
          adminId: "admin-1",
        }),
      ).rejects.toThrowError(AppError);
    }

    const s1 = await financeRepository.createCommissionSetting({
      percentage: 15,
      notes: "Initial rate",
      adminId: "admin-1",
    });
    createdSettingIds.push(s1.id);

    const crGlobal = await financeRepository.createCommissionRecord({
      staffProfileId: staffNoOverride.id,
      bookingId: booking.id,
      earningBasisInr: 4000,
      adminId: "admin-1",
    });
    expect(Number(crGlobal.commissionPercent)).toBe(15);
    expect(crGlobal.commissionAmountInr).toBe(600);

    const crOverride = await financeRepository.createCommissionRecord({
      staffProfileId: staffWithOverride.id,
      bookingId: booking.id,
      earningBasisInr: 5000,
      adminId: "admin-1",
    });
    expect(Number(crOverride.commissionPercent)).toBe(10);
    expect(crOverride.commissionAmountInr).toBe(500);

    // Changing global setting to 20% must NOT mutate crGlobal!
    const s2 = await financeRepository.createCommissionSetting({
      percentage: 20,
      notes: "Revised rate",
      adminId: "admin-1",
    });
    createdSettingIds.push(s2.id);

    const crGlobalReloaded = await prisma.commissionRecord.findUnique({ where: { id: crGlobal.id } });
    expect(Number(crGlobalReloaded?.commissionPercent)).toBe(15);
    expect(crGlobalReloaded?.commissionAmountInr).toBe(600);

    // 4b. CommissionPayment lifecycle: partial, idempotency, concurrent overpayment guard, reversal, & CommissionRecord reversal
    const cp1 = await financeRepository.recordCommissionPayment({
      commissionRecordId: crGlobal.id,
      amountInr: 250,
      paymentMethod: "UPI",
      paidAt: new Date("2027-07-04T12:00:00+05:30"),
      idempotencyKey: `${prefix}-cp1`,
      adminId: "admin-1",
    });
    expect(cp1.deduplicated).toBe(false);

    const cp1Retry = await financeRepository.recordCommissionPayment({
      commissionRecordId: crGlobal.id,
      amountInr: 250,
      paymentMethod: "UPI",
      paidAt: new Date("2027-07-04T12:00:00+05:30"),
      idempotencyKey: `${prefix}-cp1`,
      adminId: "admin-1",
    });
    expect(cp1Retry.deduplicated).toBe(true);

    // Remaining on crGlobal is ₹350 -> concurrent ₹200 + ₹200 allows only ONE to succeed!
    const concCommPay = await Promise.allSettled([
      financeRepository.recordCommissionPayment({
        commissionRecordId: crGlobal.id,
        amountInr: 200,
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-04T13:00:00+05:30"),
        idempotencyKey: `${prefix}-cpc-1`,
        adminId: "admin-1",
      }),
      financeRepository.recordCommissionPayment({
        commissionRecordId: crGlobal.id,
        amountInr: 200,
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-04T13:00:00+05:30"),
        idempotencyKey: `${prefix}-cpc-2`,
        adminId: "admin-1",
      }),
    ]);
    expect(concCommPay.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(concCommPay.filter((r) => r.status === "rejected")).toHaveLength(1);

    const cpFulfilledRes = concCommPay.find((r) => r.status === "fulfilled");
    if (!cpFulfilledRes || cpFulfilledRes.status !== "fulfilled") {
      throw new Error("Expected one concurrent commission payment to succeed");
    }
    const cpFulfilled = cpFulfilledRes.value.payment;

    // Cannot reverse crGlobal while active CommissionPayments exist
    await expect(
      financeRepository.reverseCommissionRecord({
        recordId: crGlobal.id,
        reason: "Entered wrong basis",
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // Reverse both active commission payments; duplicate reversal rejected
    await financeRepository.reverseCommissionPayment({
      paymentId: cp1.payment.id,
      reason: "Refunded",
      adminId: "admin-1",
    });
    await expect(
      financeRepository.reverseCommissionPayment({
        paymentId: cp1.payment.id,
        reason: "Duplicate",
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);
    await financeRepository.reverseCommissionPayment({
      paymentId: cpFulfilled.id,
      reason: "Refunded",
      adminId: "admin-1",
    });

    // Concurrent CommissionRecord reversal -> 1 succeeds, 1 rejected; reversed record rejects new payments
    const concRecRev = await Promise.allSettled([
      financeRepository.reverseCommissionRecord({
        recordId: crGlobal.id,
        reason: "Incorrect earning basis",
        adminId: "admin-1",
      }),
      financeRepository.reverseCommissionRecord({
        recordId: crGlobal.id,
        reason: "Concurrent reversal",
        adminId: "admin-2",
      }),
    ]);
    expect(concRecRev.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(concRecRev.filter((r) => r.status === "rejected")).toHaveLength(1);

    await expect(
      financeRepository.recordCommissionPayment({
        commissionRecordId: crGlobal.id,
        amountInr: 100,
        paymentMethod: "CASH",
        paidAt: new Date("2027-07-04T14:00:00+05:30"),
        idempotencyKey: `${prefix}-cp-after-rev`,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // 5. Reports: verify legacy non-RECEIVED receipts excluded, reversed CommissionRecord excluded, and SQL-paginated outstanding works
    const receiptsReport = await reportsRepository.generateReport({
      type: "receipts",
      from: "2027-07-01",
      to: "2027-07-05",
      page: 1,
      pageSize: 25,
      format: "json",
    });
    // Legacy PENDING (2000) + FAILED (3000) + CANCELLED (4000) must NOT be in netTotalInr (only active RECEIVED ₹6,000)
    expect(receiptsReport.totals.netTotalInr).toBe(6000);
    expect(receiptsReport.totals.reversedTotalInr).toBe(10000);

    const outstandingReport = await reportsRepository.generateReport({
      type: "outstanding",
      page: 1,
      pageSize: 25,
      format: "json",
    });
    const bkOutstandingRow = outstandingReport.rows.find((r) => r.reference === booking.referenceNumber);
    expect(bkOutstandingRow?.settledInr).toBe(6000);
    expect(bkOutstandingRow?.outstandingInr).toBe(12000);

    // Deactivated staff obligation still present in overview
    const overviewAfter = await financeAdminService.getOverview({}, logger);
    expect(
      overviewAfter.staffObligations.some(
        (o) => o.staffProfileId === staffNoOverride.id && !o.staffIsActive && o.outstandingInr === 4500,
      ),
    ).toBe(true);
  });
});
