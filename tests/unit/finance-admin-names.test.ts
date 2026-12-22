import { describe, expect, it, vi } from "vitest";
import { computeCommissionInr } from "@/lib/finance-math";
import { logger } from "@/server/lib/logger";

const { ADMIN_UUID_1, ADMIN_UUID_UNKNOWN, userFindMany, transaction, findByIdForAdmin } = vi.hoisted(() => ({
  ADMIN_UUID_1: "550e8400-e29b-41d4-a716-446655440001",
  ADMIN_UUID_UNKNOWN: "550e8400-e29b-41d4-a716-446655440999",
  userFindMany: vi.fn(),
  transaction: vi.fn(),
  findByIdForAdmin: vi.fn(),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    user: {
      findMany: userFindMany,
    },
    bookingPayment: {
      findMany: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
    },
    $transaction: transaction,
  },
}));

vi.mock("@/server/modules/bookings/booking.repository", () => ({
  bookingRepository: {
    findByIdForAdmin,
  },
}));

vi.mock("@/server/modules/finance/finance.repository", () => ({
  ACTIVE_RECEIPT_WHERE: { reversedAt: null, paymentStatus: "RECEIVED" },
  REVERSED_RECEIPT_WHERE: { OR: [{ reversedAt: { not: null } }, { paymentStatus: "REVERSED" }] },
  financeRepository: {
    getOverview: vi.fn().mockResolvedValue({
      bookingAgg: { _sum: { quotedAmountInr: 10000, establishedReceivableInr: 10000 } },
      activeReceiptAgg: { _sum: { amountInr: 5000 } },
      reversedReceiptAgg: { _sum: { amountInr: 0 } },
      staffObligationAgg: { _sum: { amountInr: 3000 } },
      activeStaffPayAgg: { _sum: { amountInr: 0 } },
      reversedStaffPayAgg: { _sum: { amountInr: 0 } },
      commissionEarnedAgg: { _sum: { commissionAmountInr: 675 } },
      activeCommissionPayAgg: { _sum: { amountInr: 0 } },
      reversedCommissionPayAgg: { _sum: { amountInr: 0 } },
      commissionSettings: [
        {
          id: "set-1",
          percentage: 15,
          notes: "Standard",
          changedBy: ADMIN_UUID_1,
          createdAt: new Date("2026-12-14T10:00:00Z"),
        },
        {
          id: "set-2",
          percentage: 10,
          notes: "Old",
          changedBy: ADMIN_UUID_UNKNOWN,
          createdAt: new Date("2026-12-13T10:00:00Z"),
        },
      ],
      bookings: [
        {
          id: "bk-1",
          referenceNumber: "SB-BKG-001001",
          bookingModel: "PACKAGE",
          status: "CONFIRMED",
          fullName: "Ravi",
          eventDate: new Date("2026-12-20"),
          quotedAmountInr: 10000,
          establishedReceivableInr: 10000,
          establishedReceivableAt: new Date("2026-12-14T10:00:00Z"),
          establishedReceivableNotes: null,
          payments: [
            {
              id: "rcpt-1",
              bookingId: "bk-1",
              amountInr: 5000,
              paymentMethod: "UPI",
              paymentStatus: "RECEIVED",
              referenceCode: "UTR-1",
              paidAt: new Date("2026-12-14T11:00:00Z"),
              notes: null,
              recordedBy: ADMIN_UUID_1,
              reversedAt: null,
              reversedBy: null,
              reversalReason: null,
              createdAt: new Date("2026-12-14T11:00:00Z"),
            },
          ],
        },
      ],
      staffObligations: [],
      commissionRecords: [],
      staffOptions: [],
      bookingOptions: [],
      adminNamesById: {
        [ADMIN_UUID_1]: "Salem Admin",
      },
    }),
  },
}));

import { formatAdminDisplayName, loadAdminNamesMap } from "@/server/auth/admin-guard";
import { bookingAdminService } from "@/server/modules/bookings/booking.admin.service";
import { financeAdminService } from "@/server/modules/finance/finance.admin.service";
import { formatReportCsv, reportsRepository } from "@/server/modules/finance/reports.repository";

describe("finance UI math & admin name resolution", () => {
  it("resolves known admin UUIDs to names and falls back to 'Admin' for unknown UUIDs", async () => {
    const overview = await financeAdminService.getOverview({}, logger);

    expect(overview.commissionSettingHistory[0].changedByName).toBe("Salem Admin");
    expect(overview.commissionSettingHistory[1].changedByName).toBe("Admin");
    expect(overview.bookings[0].receipts[0].recordedByName).toBe("Salem Admin");
  });

  it("computes live commission preview safely for invalid and valid inputs", () => {
    expect(computeCommissionInr(4500, 15)).toBe(675);
    expect(computeCommissionInr(0, 15)).toBe(0);
    expect(computeCommissionInr(Number.NaN, 15)).toBe(0);
  });

  it("resolves admin UUIDs via loadAdminNamesMap and never exposes raw UUIDs in formatAdminDisplayName", async () => {
    userFindMany.mockResolvedValueOnce([{ id: ADMIN_UUID_1, name: "Salem Bouncers" }]);

    const map = await loadAdminNamesMap([ADMIN_UUID_1, ADMIN_UUID_UNKNOWN, "customer", null]);
    expect(map).toEqual({ [ADMIN_UUID_1]: "Salem Bouncers" });
    expect(formatAdminDisplayName(ADMIN_UUID_1, map)).toBe("Salem Bouncers");
    expect(formatAdminDisplayName(ADMIN_UUID_UNKNOWN, map)).toBe("Admin");
    expect(formatAdminDisplayName("customer", map)).toBe("customer");
    expect(formatAdminDisplayName(null, map)).toBe("Admin");
  });

  it("resolves recordedBy admin UUID to admin name in Customer Receipts Report and CSV export", async () => {
    transaction.mockResolvedValueOnce([
      [
        {
          id: "rcpt-1",
          amountInr: 12000,
          paymentMethod: "UPI",
          paymentStatus: "RECEIVED",
          referenceCode: "UTR-100",
          paidAt: new Date("2026-12-14T10:00:00Z"),
          recordedBy: ADMIN_UUID_1,
          reversedAt: null,
          reversalReason: null,
          createdAt: new Date("2026-12-14T10:00:00Z"),
          booking: { referenceNumber: "SB-BKG-001001", fullName: "Arjun Kumar" },
        },
        {
          id: "rcpt-2",
          amountInr: 5000,
          paymentMethod: "CASH",
          paymentStatus: "RECEIVED",
          referenceCode: null,
          paidAt: new Date("2026-12-14T11:00:00Z"),
          recordedBy: ADMIN_UUID_UNKNOWN,
          reversedAt: null,
          reversalReason: null,
          createdAt: new Date("2026-12-14T11:00:00Z"),
          booking: { referenceNumber: "SB-BKG-001002", fullName: "Priya R." },
        },
      ],
      2,
      { _sum: { amountInr: 17000 } },
      { _sum: { amountInr: 0 } },
      { _sum: { amountInr: 17000 } },
    ]);
    userFindMany.mockResolvedValueOnce([{ id: ADMIN_UUID_1, name: "Salem Bouncers" }]);

    const report = await reportsRepository.generateReport({
      type: "receipts",
      page: 1,
      pageSize: 25,
      format: "json",
    });

    expect(report.rows[0].recordedBy).toBe("Salem Bouncers");
    expect(report.rows[1].recordedBy).toBe("Admin");

    const csv = formatReportCsv(report);
    expect(csv).toContain("Salem Bouncers");
    expect(csv).not.toContain(ADMIN_UUID_1);
    expect(csv).not.toContain(ADMIN_UUID_UNKNOWN);
  });

  it("resolves admin UUIDs in booking statusHistory while preserving 'customer'", async () => {
    findByIdForAdmin.mockResolvedValueOnce({
      id: "bk-1",
      referenceNumber: "SB-BKG-001001",
      bookingModel: "PACKAGE",
      status: "CONFIRMED",
      statusUpdatedAt: new Date("2026-12-14T10:00:00Z"),
      submittedAt: new Date("2026-12-14T09:00:00Z"),
      fullName: "Arjun Kumar",
      normalizedPhone: "+919876543210",
      email: "arjun@example.com",
      eventType: "Wedding",
      eventDate: new Date("2026-12-25"),
      endDate: null,
      venue: "Salem",
      staffCount: 4,
      quotedAmountInr: 12000,
      notificationStatus: "SENT",
      notificationAttempts: 1,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543210",
      startTime: "18:00",
      durationLabel: "6 hours",
      notes: null,
      quotationNotes: null,
      quotationSnapshot: null,
      notificationLastAttemptAt: null,
      notificationNextAttemptAt: null,
      notificationSentAt: null,
      notificationLastError: null,
      services: [],
      staffSelections: [],
      packageSelections: [],
      statusHistory: [
        {
          id: "h-1",
          fromStatus: null,
          toStatus: "PENDING",
          note: "Submitted",
          changedBy: "customer",
          createdAt: new Date("2026-12-14T09:00:00Z"),
        },
        {
          id: "h-2",
          fromStatus: "PENDING",
          toStatus: "CONFIRMED",
          note: "Confirmed",
          changedBy: ADMIN_UUID_1,
          createdAt: new Date("2026-12-14T10:00:00Z"),
        },
      ],
    });
    userFindMany.mockResolvedValueOnce([{ id: ADMIN_UUID_1, name: "Salem Bouncers" }]);

    const detail = await bookingAdminService.getBooking("bk-1", logger);
    expect(detail.statusHistory[0].changedBy).toBe("customer");
    expect(detail.statusHistory[1].changedBy).toBe("Salem Bouncers");
  });
});
