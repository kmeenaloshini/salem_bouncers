import { Prisma } from "@prisma/client";
import { addCalendarDays, buildIstDate } from "@/lib/booking-interval";
import { prisma } from "@/server/db/prisma";
import { AppError, notFound, validationError } from "@/server/lib/errors";
import type { FinancePaymentMethodValue } from "@/types/finance-api";
import { computeCommissionInr } from "./finance.admin.schema";

export const ACTIVE_RECEIPT_WHERE: Prisma.BookingPaymentWhereInput = {
  reversedAt: null,
  paymentStatus: "RECEIVED",
};

export const REVERSED_RECEIPT_WHERE: Prisma.BookingPaymentWhereInput = {
  OR: [{ reversedAt: { not: null } }, { paymentStatus: "REVERSED" }],
};

function istRangeWhere(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: buildIstDate(from, 0, 0, 0) } : {}),
    ...(to ? { lt: buildIstDate(addCalendarDays(to, 1), 0, 0, 0) } : {}),
  };
}

export const financeRepository = {
  async getOverview(filter: { from?: string; to?: string }) {
    const paidAtRange = istRangeWhere(filter.from, filter.to);
    const createdAtRange = istRangeWhere(filter.from, filter.to);

    const [
      bookingAgg,
      activeReceiptAgg,
      reversedReceiptAgg,
      staffObligationAgg,
      activeStaffPayAgg,
      reversedStaffPayAgg,
      commissionEarnedAgg,
      activeCommissionPayAgg,
      reversedCommissionPayAgg,
      commissionSettings,
      bookings,
      staffObligations,
      commissionRecords,
      staffOptions,
      bookingOptions,
    ] = await prisma.$transaction([
      prisma.booking.aggregate({
        where: createdAtRange ? { submittedAt: createdAtRange } : undefined,
        _sum: { quotedAmountInr: true, establishedReceivableInr: true },
      }),
      prisma.bookingPayment.aggregate({
        where: {
          ...ACTIVE_RECEIPT_WHERE,
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.bookingPayment.aggregate({
        where: {
          ...REVERSED_RECEIPT_WHERE,
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.staffPaymentObligation.aggregate({
        where: createdAtRange ? { createdAt: createdAtRange } : undefined,
        _sum: { amountInr: true },
      }),
      prisma.staffPayment.aggregate({
        where: {
          reversedAt: null,
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.staffPayment.aggregate({
        where: {
          reversedAt: { not: null },
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.commissionRecord.aggregate({
        where: {
          reversedAt: null,
          ...(createdAtRange ? { createdAt: createdAtRange } : {}),
        },
        _sum: { commissionAmountInr: true },
      }),
      prisma.commissionPayment.aggregate({
        where: {
          reversedAt: null,
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.commissionPayment.aggregate({
        where: {
          reversedAt: { not: null },
          ...(paidAtRange ? { paidAt: paidAtRange } : {}),
        },
        _sum: { amountInr: true },
      }),
      prisma.commissionSetting.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.findMany({
        take: 50,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          referenceNumber: true,
          bookingModel: true,
          status: true,
          fullName: true,
          eventDate: true,
          quotedAmountInr: true,
          establishedReceivableInr: true,
          establishedReceivableAt: true,
          establishedReceivableNotes: true,
          payments: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              bookingId: true,
              amountInr: true,
              paymentMethod: true,
              paymentStatus: true,
              referenceCode: true,
              paidAt: true,
              notes: true,
              recordedBy: true,
              reversedAt: true,
              reversedBy: true,
              reversalReason: true,
              createdAt: true,
            },
          },
        },
      }),
      prisma.staffPaymentObligation.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          staffProfileId: true,
          bookingId: true,
          amountInr: true,
          description: true,
          dueDate: true,
          createdBy: true,
          createdAt: true,
          staffProfile: { select: { code: true, displayName: true, isActive: true } },
          booking: { select: { referenceNumber: true } },
          payments: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              obligationId: true,
              staffProfileId: true,
              amountInr: true,
              paymentMethod: true,
              referenceCode: true,
              paidAt: true,
              notes: true,
              recordedBy: true,
              reversedAt: true,
              reversedBy: true,
              reversalReason: true,
              createdAt: true,
            },
          },
        },
      }),
      prisma.commissionRecord.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          staffProfileId: true,
          bookingId: true,
          earningBasisInr: true,
          commissionPercent: true,
          commissionAmountInr: true,
          notes: true,
          recordedBy: true,
          reversedAt: true,
          reversedBy: true,
          reversalReason: true,
          createdAt: true,
          staffProfile: { select: { code: true, displayName: true, isActive: true } },
          booking: { select: { referenceNumber: true } },
          payments: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              commissionRecordId: true,
              amountInr: true,
              paymentMethod: true,
              referenceCode: true,
              paidAt: true,
              notes: true,
              recordedBy: true,
              reversedAt: true,
              reversedBy: true,
              reversalReason: true,
              createdAt: true,
            },
          },
        },
      }),
      prisma.staffProfile.findMany({
        orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
        select: {
          id: true,
          code: true,
          displayName: true,
          isActive: true,
          commissionPercentOverride: true,
          internalSalaryInr: true,
        },
      }),
      prisma.booking.findMany({
        take: 100,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          referenceNumber: true,
          fullName: true,
          eventDate: true,
        },
      }),
    ]);

    const adminUuidSet = new Set<string>();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const collectAdminId = (value: string | null | undefined) => {
      if (value && uuidPattern.test(value)) adminUuidSet.add(value);
    };

    for (const cs of commissionSettings) collectAdminId(cs.changedBy);
    for (const b of bookings) {
      for (const p of b.payments) {
        collectAdminId(p.recordedBy);
        collectAdminId(p.reversedBy);
      }
    }
    for (const ob of staffObligations) {
      collectAdminId(ob.createdBy);
      for (const p of ob.payments) {
        collectAdminId(p.recordedBy);
        collectAdminId(p.reversedBy);
      }
    }
    for (const cr of commissionRecords) {
      collectAdminId(cr.recordedBy);
      collectAdminId(cr.reversedBy);
      for (const p of cr.payments) {
        collectAdminId(p.recordedBy);
        collectAdminId(p.reversedBy);
      }
    }

    const adminNamesById: Record<string, string> = {};
    if (adminUuidSet.size > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: [...adminUuidSet] } },
        select: { id: true, name: true },
      });
      for (const u of users) {
        adminNamesById[u.id] = u.name;
      }
    }

    return {
      bookingAgg,
      activeReceiptAgg,
      reversedReceiptAgg,
      staffObligationAgg,
      activeStaffPayAgg,
      reversedStaffPayAgg,
      commissionEarnedAgg,
      activeCommissionPayAgg,
      reversedCommissionPayAgg,
      commissionSettings,
      bookings,
      staffObligations,
      commissionRecords,
      staffOptions,
      bookingOptions,
      adminNamesById,
    };
  },

  async establishBookingReceivable(params: {
    bookingId: string;
    establishedReceivableInr: number;
    notes?: string;
    adminId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${params.bookingId}::uuid FOR UPDATE`,
      );
      const booking = await tx.booking.findUnique({
        where: { id: params.bookingId },
        select: { id: true, status: true, establishedReceivableInr: true },
      });
      if (!booking) throw notFound("Booking not found.");
      if (booking.status === "CANCELLED") {
        throw validationError({
          establishedReceivableInr: "Cannot establish a receivable on a cancelled booking.",
        });
      }
      if (booking.establishedReceivableInr !== null) {
        throw new AppError(
          "IDEMPOTENCY_CONFLICT",
          409,
          "Customer receivable has already been established for this booking and cannot be silently overwritten.",
        );
      }

      const activeReceipts = await tx.bookingPayment.aggregate({
        where: { bookingId: params.bookingId, ...ACTIVE_RECEIPT_WHERE },
        _sum: { amountInr: true },
      });
      const received = activeReceipts._sum.amountInr ?? 0;
      if (params.establishedReceivableInr < received) {
        throw validationError({
          establishedReceivableInr: `Receivable cannot be less than already-received payments (₹${received.toLocaleString("en-IN")}).`,
        });
      }

      return tx.booking.update({
        where: { id: params.bookingId },
        data: {
          establishedReceivableInr: params.establishedReceivableInr,
          establishedReceivableAt: new Date(),
          establishedReceivableBy: params.adminId,
          establishedReceivableNotes: params.notes ?? null,
        },
        select: {
          id: true,
          referenceNumber: true,
          establishedReceivableInr: true,
          establishedReceivableAt: true,
        },
      });
    });
  },

  async recordCustomerReceipt(params: {
    bookingId: string;
    amountInr: number;
    paymentMethod: FinancePaymentMethodValue;
    referenceCode?: string;
    paidAt: Date;
    notes?: string;
    idempotencyKey: string;
    adminId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existingByKey = await tx.bookingPayment.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existingByKey) return { receipt: existingByKey, deduplicated: true };

      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${params.bookingId}::uuid FOR UPDATE`,
      );
      const booking = await tx.booking.findUnique({
        where: { id: params.bookingId },
        select: { id: true, status: true, establishedReceivableInr: true },
      });
      if (!booking) throw notFound("Booking not found.");
      if (booking.status === "CANCELLED") {
        throw validationError({ amountInr: "Cannot record receipts for a cancelled booking." });
      }
      if (booking.establishedReceivableInr === null) {
        throw validationError({
          amountInr: "Establish the booking receivable before recording customer receipts.",
        });
      }

      const activeAgg = await tx.bookingPayment.aggregate({
        where: { bookingId: params.bookingId, ...ACTIVE_RECEIPT_WHERE },
        _sum: { amountInr: true },
      });
      const alreadyReceived = activeAgg._sum.amountInr ?? 0;
      const remaining = booking.establishedReceivableInr - alreadyReceived;
      if (params.amountInr > remaining) {
        throw validationError({
          amountInr: `Receipt exceeds remaining receivable (₹${remaining.toLocaleString("en-IN")}).`,
        });
      }

      const receipt = await tx.bookingPayment.create({
        data: {
          bookingId: params.bookingId,
          amountInr: params.amountInr,
          paymentMethod: params.paymentMethod,
          paymentStatus: "RECEIVED",
          referenceCode: params.referenceCode ?? null,
          paidAt: params.paidAt,
          notes: params.notes ?? null,
          recordedBy: params.adminId,
          idempotencyKey: params.idempotencyKey,
        },
      });
      return { receipt, deduplicated: false };
    });
  },

  async reverseCustomerReceipt(params: { receiptId: string; reason: string; adminId: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "BookingPayment" WHERE "id" = ${params.receiptId}::uuid FOR UPDATE`,
      );
      const current = await tx.bookingPayment.findUnique({
        where: { id: params.receiptId },
        select: { id: true, reversedAt: true },
      });
      if (!current) throw notFound("Receipt record not found.");
      if (current.reversedAt !== null) {
        throw validationError({ reason: "This receipt has already been reversed." });
      }

      return tx.bookingPayment.update({
        where: { id: params.receiptId },
        data: {
          paymentStatus: "REVERSED",
          reversedAt: new Date(),
          reversedBy: params.adminId,
          reversalReason: params.reason,
        },
      });
    });
  },

  async createStaffObligation(params: {
    staffProfileId: string;
    bookingId: string | null;
    amountInr: number;
    description: string;
    dueDate: Date | null;
    adminId: string;
  }) {
    const staff = await prisma.staffProfile.findUnique({
      where: { id: params.staffProfileId },
      select: { id: true },
    });
    if (!staff) throw validationError({ staffProfileId: "Selected staff profile not found." });

    if (params.bookingId) {
      const booking = await prisma.booking.findUnique({
        where: { id: params.bookingId },
        select: { id: true },
      });
      if (!booking) throw validationError({ bookingId: "Selected booking not found." });
    }

    return prisma.staffPaymentObligation.create({
      data: {
        staffProfileId: params.staffProfileId,
        bookingId: params.bookingId,
        amountInr: params.amountInr,
        description: params.description,
        dueDate: params.dueDate,
        createdBy: params.adminId,
      },
    });
  },

  async recordStaffPayment(params: {
    obligationId: string;
    amountInr: number;
    paymentMethod: FinancePaymentMethodValue;
    referenceCode?: string;
    paidAt: Date;
    notes?: string;
    idempotencyKey: string;
    adminId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existingByKey = await tx.staffPayment.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existingByKey) return { payment: existingByKey, deduplicated: true };

      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "StaffPaymentObligation" WHERE "id" = ${params.obligationId}::uuid FOR UPDATE`,
      );
      const obligation = await tx.staffPaymentObligation.findUnique({
        where: { id: params.obligationId },
        select: { id: true, staffProfileId: true, amountInr: true },
      });
      if (!obligation) throw notFound("Staff payment obligation not found.");

      const activePaidAgg = await tx.staffPayment.aggregate({
        where: { obligationId: params.obligationId, reversedAt: null },
        _sum: { amountInr: true },
      });
      const paid = activePaidAgg._sum.amountInr ?? 0;
      const remaining = obligation.amountInr - paid;
      if (params.amountInr > remaining) {
        throw validationError({
          amountInr: `Payment exceeds remaining obligation (₹${remaining.toLocaleString("en-IN")}).`,
        });
      }

      const payment = await tx.staffPayment.create({
        data: {
          obligationId: obligation.id,
          staffProfileId: obligation.staffProfileId,
          amountInr: params.amountInr,
          paymentMethod: params.paymentMethod,
          referenceCode: params.referenceCode ?? null,
          paidAt: params.paidAt,
          notes: params.notes ?? null,
          recordedBy: params.adminId,
          idempotencyKey: params.idempotencyKey,
        },
      });
      return { payment, deduplicated: false };
    });
  },

  async reverseStaffPayment(params: { paymentId: string; reason: string; adminId: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "StaffPayment" WHERE "id" = ${params.paymentId}::uuid FOR UPDATE`,
      );
      const current = await tx.staffPayment.findUnique({
        where: { id: params.paymentId },
        select: { id: true, reversedAt: true },
      });
      if (!current) throw notFound("Staff payment record not found.");
      if (current.reversedAt !== null) {
        throw validationError({ reason: "This staff payment has already been reversed." });
      }

      return tx.staffPayment.update({
        where: { id: params.paymentId },
        data: {
          reversedAt: new Date(),
          reversedBy: params.adminId,
          reversalReason: params.reason,
        },
      });
    });
  },

  async createCommissionSetting(params: { percentage: number; notes?: string; adminId: string }) {
    return prisma.commissionSetting.create({
      data: {
        percentage: new Prisma.Decimal(params.percentage.toFixed(2)),
        notes: params.notes ?? null,
        changedBy: params.adminId,
      },
    });
  },

  async createCommissionRecord(params: {
    staffProfileId: string;
    bookingId: string | null;
    earningBasisInr: number;
    notes?: string;
    adminId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const staff = await tx.staffProfile.findUnique({
        where: { id: params.staffProfileId },
        select: { id: true, commissionPercentOverride: true },
      });
      if (!staff) throw validationError({ staffProfileId: "Selected staff profile not found." });

      if (params.bookingId) {
        const booking = await prisma.booking.findUnique({
          where: { id: params.bookingId },
          select: { id: true },
        });
        if (!booking) throw validationError({ bookingId: "Selected booking not found." });
      }

      const latestGlobal = await tx.commissionSetting.findFirst({
        orderBy: { createdAt: "desc" },
        select: { percentage: true },
      });

      const effectivePercent = staff.commissionPercentOverride ?? latestGlobal?.percentage ?? null;
      if (effectivePercent === null) {
        throw validationError({
          earningBasisInr:
            "No commission percentage is configured for this staff member or globally. Configure a commission setting first.",
        });
      }

      const pctNum = Number(effectivePercent);
      const commissionAmountInr = computeCommissionInr(params.earningBasisInr, pctNum);

      return tx.commissionRecord.create({
        data: {
          staffProfileId: params.staffProfileId,
          bookingId: params.bookingId,
          earningBasisInr: params.earningBasisInr,
          commissionPercent: new Prisma.Decimal(pctNum.toFixed(2)),
          commissionAmountInr,
          notes: params.notes ?? null,
          recordedBy: params.adminId,
        },
      });
    });
  },

  async recordCommissionPayment(params: {
    commissionRecordId: string;
    amountInr: number;
    paymentMethod: FinancePaymentMethodValue;
    referenceCode?: string;
    paidAt: Date;
    notes?: string;
    idempotencyKey: string;
    adminId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existingByKey = await tx.commissionPayment.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existingByKey) return { payment: existingByKey, deduplicated: true };

      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "CommissionRecord" WHERE "id" = ${params.commissionRecordId}::uuid FOR UPDATE`,
      );
      const record = await tx.commissionRecord.findUnique({
        where: { id: params.commissionRecordId },
        select: { id: true, commissionAmountInr: true, reversedAt: true },
      });
      if (!record) throw notFound("Commission record not found.");
      if (record.reversedAt !== null) {
        throw validationError({
          commissionRecordId: "Cannot record payments against a reversed commission record.",
        });
      }

      const activeAgg = await tx.commissionPayment.aggregate({
        where: { commissionRecordId: params.commissionRecordId, reversedAt: null },
        _sum: { amountInr: true },
      });
      const paid = activeAgg._sum.amountInr ?? 0;
      const remaining = record.commissionAmountInr - paid;
      if (params.amountInr > remaining) {
        throw validationError({
          amountInr: `Payment exceeds remaining commission (₹${remaining.toLocaleString("en-IN")}).`,
        });
      }

      const payment = await tx.commissionPayment.create({
        data: {
          commissionRecordId: record.id,
          amountInr: params.amountInr,
          paymentMethod: params.paymentMethod,
          referenceCode: params.referenceCode ?? null,
          paidAt: params.paidAt,
          notes: params.notes ?? null,
          recordedBy: params.adminId,
          idempotencyKey: params.idempotencyKey,
        },
      });
      return { payment, deduplicated: false };
    });
  },

  async reverseCommissionPayment(params: { paymentId: string; reason: string; adminId: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "CommissionPayment" WHERE "id" = ${params.paymentId}::uuid FOR UPDATE`,
      );
      const current = await tx.commissionPayment.findUnique({
        where: { id: params.paymentId },
        select: { id: true, reversedAt: true },
      });
      if (!current) throw notFound("Commission payment record not found.");
      if (current.reversedAt !== null) {
        throw validationError({ reason: "This commission payment has already been reversed." });
      }

      return tx.commissionPayment.update({
        where: { id: params.paymentId },
        data: {
          reversedAt: new Date(),
          reversedBy: params.adminId,
          reversalReason: params.reason,
        },
      });
    });
  },

  async reverseCommissionRecord(params: { recordId: string; reason: string; adminId: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "CommissionRecord" WHERE "id" = ${params.recordId}::uuid FOR UPDATE`,
      );
      const current = await tx.commissionRecord.findUnique({
        where: { id: params.recordId },
        select: { id: true, reversedAt: true },
      });
      if (!current) throw notFound("Commission record not found.");
      if (current.reversedAt !== null) {
        throw validationError({ reason: "This commission record has already been reversed." });
      }

      const activePayments = await tx.commissionPayment.count({
        where: { commissionRecordId: params.recordId, reversedAt: null },
      });
      if (activePayments > 0) {
        throw validationError({
          reason: "Reverse all active commission payments before reversing this commission record.",
        });
      }

      return tx.commissionRecord.update({
        where: { id: params.recordId },
        data: {
          reversedAt: new Date(),
          reversedBy: params.adminId,
          reversalReason: params.reason,
        },
      });
    });
  },
};
