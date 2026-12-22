import type { AdminIdentity } from "@/server/auth/admin-guard";
import type { Logger } from "@/server/lib/logger";
import type {
  AdminFinanceOverviewData,
  AdminReportResult,
  FinancePaymentMethodValue,
} from "@/types/finance-api";
import type { AdminReportQuery } from "./finance.admin.schema";
import { financeRepository } from "./finance.repository";
import { reportsRepository } from "./reports.repository";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveAdminName(
  rawId: string | null | undefined,
  namesById: Record<string, string>,
): string | undefined {
  if (!rawId) return undefined;
  if (namesById[rawId]) return namesById[rawId];
  return UUID_RE.test(rawId) ? "Admin" : rawId;
}

export const financeAdminService = {
  async getOverview(
    filter: { from?: string; to?: string },
    log: Logger,
  ): Promise<AdminFinanceOverviewData> {
    const raw = await financeRepository.getOverview(filter);
    const adminNamesById = raw.adminNamesById ?? {};

    const bookings = raw.bookings.map((b) => {
      const activeReceivedInr = b.payments
        .filter((p) => !p.reversedAt && p.paymentStatus === "RECEIVED")
        .reduce((acc, p) => acc + p.amountInr, 0);
      const reversedReceivedInr = b.payments
        .filter((p) => Boolean(p.reversedAt) || p.paymentStatus === "REVERSED")
        .reduce((acc, p) => acc + p.amountInr, 0);

      return {
        bookingId: b.id,
        referenceNumber: b.referenceNumber,
        bookingModel: b.bookingModel,
        status: b.status,
        fullName: b.fullName,
        eventDate: b.eventDate.toISOString().slice(0, 10),
        quotedAmountInr: b.quotedAmountInr,
        establishedReceivableInr: b.establishedReceivableInr,
        establishedReceivableAt: b.establishedReceivableAt?.toISOString() ?? null,
        establishedReceivableNotes: b.establishedReceivableNotes,
        activeReceivedInr,
        reversedReceivedInr,
        outstandingInr:
          b.establishedReceivableInr !== null
            ? Math.max(0, b.establishedReceivableInr - activeReceivedInr)
            : null,
        receipts: b.payments.map((p) => ({
          id: p.id,
          bookingId: p.bookingId,
          bookingReference: b.referenceNumber,
          customerName: b.fullName,
          amountInr: p.amountInr,
          paymentMethod: p.paymentMethod,
          paymentStatus: p.paymentStatus,
          referenceCode: p.referenceCode,
          paidAt: p.paidAt?.toISOString() ?? null,
          notes: p.notes,
          recordedBy: p.recordedBy,
          recordedByName: resolveAdminName(p.recordedBy, adminNamesById) ?? null,
          reversedAt: p.reversedAt?.toISOString() ?? null,
          reversedBy: p.reversedBy,
          reversedByName: resolveAdminName(p.reversedBy, adminNamesById) ?? null,
          reversalReason: p.reversalReason,
          createdAt: p.createdAt.toISOString(),
        })),
      };
    });

    const staffObligations = raw.staffObligations.map((ob) => {
      const activePaidInr = ob.payments
        .filter((p) => !p.reversedAt)
        .reduce((acc, p) => acc + p.amountInr, 0);
      const reversedPaidInr = ob.payments
        .filter((p) => p.reversedAt)
        .reduce((acc, p) => acc + p.amountInr, 0);

      return {
        id: ob.id,
        staffProfileId: ob.staffProfileId,
        staffName: ob.staffProfile.displayName,
        staffCode: ob.staffProfile.code,
        staffIsActive: ob.staffProfile.isActive,
        bookingId: ob.bookingId,
        bookingReference: ob.booking?.referenceNumber ?? null,
        amountInr: ob.amountInr,
        description: ob.description,
        dueDate: ob.dueDate ? ob.dueDate.toISOString().slice(0, 10) : null,
        activePaidInr,
        reversedPaidInr,
        outstandingInr: Math.max(0, ob.amountInr - activePaidInr),
        createdBy: ob.createdBy,
        createdByName: resolveAdminName(ob.createdBy, adminNamesById) ?? "Admin",
        createdAt: ob.createdAt.toISOString(),
        payments: ob.payments.map((p) => ({
          id: p.id,
          obligationId: p.obligationId,
          staffProfileId: p.staffProfileId,
          staffName: ob.staffProfile.displayName,
          staffCode: ob.staffProfile.code,
          amountInr: p.amountInr,
          paymentMethod: p.paymentMethod as FinancePaymentMethodValue,
          referenceCode: p.referenceCode,
          paidAt: p.paidAt.toISOString(),
          notes: p.notes,
          recordedBy: p.recordedBy,
          recordedByName: resolveAdminName(p.recordedBy, adminNamesById) ?? "Admin",
          reversedAt: p.reversedAt?.toISOString() ?? null,
          reversedBy: p.reversedBy,
          reversedByName: resolveAdminName(p.reversedBy, adminNamesById) ?? null,
          reversalReason: p.reversalReason,
          createdAt: p.createdAt.toISOString(),
        })),
      };
    });

    const commissionRecords = raw.commissionRecords.map((cr) => {
      const activePaidInr = cr.payments
        .filter((p) => !p.reversedAt)
        .reduce((acc, p) => acc + p.amountInr, 0);
      const reversedPaidInr = cr.payments
        .filter((p) => p.reversedAt)
        .reduce((acc, p) => acc + p.amountInr, 0);

      return {
        id: cr.id,
        staffProfileId: cr.staffProfileId,
        staffName: cr.staffProfile.displayName,
        staffCode: cr.staffProfile.code,
        staffIsActive: cr.staffProfile.isActive,
        bookingId: cr.bookingId,
        bookingReference: cr.booking?.referenceNumber ?? null,
        earningBasisInr: cr.earningBasisInr,
        commissionPercent: Number(cr.commissionPercent),
        commissionAmountInr: cr.commissionAmountInr,
        activePaidInr,
        reversedPaidInr,
        outstandingInr: cr.reversedAt ? 0 : Math.max(0, cr.commissionAmountInr - activePaidInr),
        notes: cr.notes,
        recordedBy: cr.recordedBy,
        recordedByName: resolveAdminName(cr.recordedBy, adminNamesById) ?? "Admin",
        reversedAt: cr.reversedAt?.toISOString() ?? null,
        reversedBy: cr.reversedBy,
        reversedByName: resolveAdminName(cr.reversedBy, adminNamesById) ?? null,
        reversalReason: cr.reversalReason,
        createdAt: cr.createdAt.toISOString(),
        payments: cr.payments.map((p) => ({
          id: p.id,
          commissionRecordId: p.commissionRecordId,
          amountInr: p.amountInr,
          paymentMethod: p.paymentMethod as FinancePaymentMethodValue,
          referenceCode: p.referenceCode,
          paidAt: p.paidAt.toISOString(),
          notes: p.notes,
          recordedBy: p.recordedBy,
          recordedByName: resolveAdminName(p.recordedBy, adminNamesById) ?? "Admin",
          reversedAt: p.reversedAt?.toISOString() ?? null,
          reversedBy: p.reversedBy,
          reversedByName: resolveAdminName(p.reversedBy, adminNamesById) ?? null,
          reversalReason: p.reversalReason,
          createdAt: p.createdAt.toISOString(),
        })),
      };
    });

    const establishedReceivablesInr = raw.bookingAgg._sum.establishedReceivableInr ?? 0;
    const customerReceiptsNetInr = raw.activeReceiptAgg._sum.amountInr ?? 0;
    const staffObligationsInr = raw.staffObligationAgg._sum.amountInr ?? 0;
    const staffPaymentsNetInr = raw.activeStaffPayAgg._sum.amountInr ?? 0;
    const commissionEarnedInr = raw.commissionEarnedAgg._sum.commissionAmountInr ?? 0;
    const commissionPaidNetInr = raw.activeCommissionPayAgg._sum.amountInr ?? 0;

    const commissionSettingHistory = raw.commissionSettings.map((s) => ({
      id: s.id,
      percentage: Number(s.percentage),
      notes: s.notes,
      changedBy: s.changedBy,
      changedByName: resolveAdminName(s.changedBy, adminNamesById) ?? "Admin",
      createdAt: s.createdAt.toISOString(),
    }));

    log.info("admin finance overview loaded", {
      bookingsCount: bookings.length,
      obligationsCount: staffObligations.length,
      commissionsCount: commissionRecords.length,
    });

    return {
      filter: { from: filter.from ?? null, to: filter.to ?? null },
      summary: {
        quotedTotalInr: raw.bookingAgg._sum.quotedAmountInr ?? 0,
        establishedReceivablesInr,
        customerReceiptsNetInr,
        customerReceiptsReversedInr: raw.reversedReceiptAgg._sum.amountInr ?? 0,
        customerOutstandingInr: Math.max(0, establishedReceivablesInr - customerReceiptsNetInr),
        staffObligationsInr,
        staffPaymentsNetInr,
        staffPaymentsReversedInr: raw.reversedStaffPayAgg._sum.amountInr ?? 0,
        staffOutstandingInr: Math.max(0, staffObligationsInr - staffPaymentsNetInr),
        commissionEarnedInr,
        commissionPaidNetInr,
        commissionPaidReversedInr: raw.reversedCommissionPayAgg._sum.amountInr ?? 0,
        commissionOutstandingInr: Math.max(0, commissionEarnedInr - commissionPaidNetInr),
      },
      currentGlobalCommissionSetting: commissionSettingHistory[0] ?? null,
      commissionSettingHistory,
      bookings,
      staffObligations,
      commissionRecords,
      staffOptions: raw.staffOptions.map((s) => ({
        id: s.id,
        code: s.code,
        displayName: s.displayName,
        isActive: s.isActive,
        commissionPercentOverride:
          s.commissionPercentOverride !== null ? Number(s.commissionPercentOverride) : null,
        internalSalaryInr: s.internalSalaryInr ?? null,
      })),
      bookingOptions: raw.bookingOptions.map((b) => ({
        id: b.id,
        referenceNumber: b.referenceNumber,
        fullName: b.fullName,
        eventDate: b.eventDate.toISOString().slice(0, 10),
      })),
    };
  },

  async establishReceivable(
    bookingId: string,
    input: { establishedReceivableInr: number; notes?: string },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.establishBookingReceivable({
      bookingId,
      establishedReceivableInr: input.establishedReceivableInr,
      notes: input.notes,
      adminId: admin.adminId,
    });
    log.info("booking receivable established", {
      bookingId: res.id,
      amountInr: res.establishedReceivableInr,
      adminId: admin.adminId,
    });
    return res;
  },

  async recordReceipt(
    bookingId: string,
    input: {
      amountInr: number;
      paymentMethod: FinancePaymentMethodValue;
      referenceCode?: string;
      paidAt: Date;
      notes?: string;
      idempotencyKey: string;
    },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.recordCustomerReceipt({
      bookingId,
      ...input,
      adminId: admin.adminId,
    });
    log.info("customer receipt recorded", {
      receiptId: res.receipt.id,
      bookingId,
      amountInr: res.receipt.amountInr,
      deduplicated: res.deduplicated,
      adminId: admin.adminId,
    });
    return res;
  },

  async reverseReceipt(receiptId: string, reason: string, admin: AdminIdentity, log: Logger) {
    const res = await financeRepository.reverseCustomerReceipt({
      receiptId,
      reason,
      adminId: admin.adminId,
    });
    log.info("customer receipt reversed", { receiptId, adminId: admin.adminId });
    return res;
  },

  async createStaffObligation(
    input: {
      staffProfileId: string;
      bookingId: string | null;
      amountInr: number;
      description: string;
      dueDate: Date | null;
    },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.createStaffObligation({ ...input, adminId: admin.adminId });
    log.info("staff payment obligation created", {
      obligationId: res.id,
      staffProfileId: res.staffProfileId,
      amountInr: res.amountInr,
      adminId: admin.adminId,
    });
    return res;
  },

  async recordStaffPayment(
    input: {
      obligationId: string;
      amountInr: number;
      paymentMethod: FinancePaymentMethodValue;
      referenceCode?: string;
      paidAt: Date;
      notes?: string;
      idempotencyKey: string;
    },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.recordStaffPayment({ ...input, adminId: admin.adminId });
    log.info("staff payment recorded", {
      paymentId: res.payment.id,
      obligationId: input.obligationId,
      amountInr: res.payment.amountInr,
      deduplicated: res.deduplicated,
      adminId: admin.adminId,
    });
    return res;
  },

  async reverseStaffPayment(paymentId: string, reason: string, admin: AdminIdentity, log: Logger) {
    const res = await financeRepository.reverseStaffPayment({
      paymentId,
      reason,
      adminId: admin.adminId,
    });
    log.info("staff payment reversed", { paymentId, adminId: admin.adminId });
    return res;
  },

  async createCommissionSetting(
    input: { percentage: number; notes?: string },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.createCommissionSetting({ ...input, adminId: admin.adminId });
    log.info("global commission setting updated", {
      settingId: res.id,
      percentage: Number(res.percentage),
      adminId: admin.adminId,
    });
    return res;
  },

  async createCommissionRecord(
    input: { staffProfileId: string; bookingId: string | null; earningBasisInr: number; notes?: string },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.createCommissionRecord({ ...input, adminId: admin.adminId });
    log.info("commission record created", {
      recordId: res.id,
      staffProfileId: res.staffProfileId,
      commissionAmountInr: res.commissionAmountInr,
      adminId: admin.adminId,
    });
    return res;
  },

  async recordCommissionPayment(
    input: {
      commissionRecordId: string;
      amountInr: number;
      paymentMethod: FinancePaymentMethodValue;
      referenceCode?: string;
      paidAt: Date;
      notes?: string;
      idempotencyKey: string;
    },
    admin: AdminIdentity,
    log: Logger,
  ) {
    const res = await financeRepository.recordCommissionPayment({ ...input, adminId: admin.adminId });
    log.info("commission payment recorded", {
      paymentId: res.payment.id,
      commissionRecordId: input.commissionRecordId,
      amountInr: res.payment.amountInr,
      deduplicated: res.deduplicated,
      adminId: admin.adminId,
    });
    return res;
  },

  async reverseCommissionPayment(paymentId: string, reason: string, admin: AdminIdentity, log: Logger) {
    const res = await financeRepository.reverseCommissionPayment({
      paymentId,
      reason,
      adminId: admin.adminId,
    });
    log.info("commission payment reversed", { paymentId, adminId: admin.adminId });
    return res;
  },

  async reverseCommissionRecord(recordId: string, reason: string, admin: AdminIdentity, log: Logger) {
    const res = await financeRepository.reverseCommissionRecord({
      recordId,
      reason,
      adminId: admin.adminId,
    });
    log.info("commission record reversed", { recordId, adminId: admin.adminId });
    return res;
  },

  async getReport(query: AdminReportQuery, log: Logger): Promise<AdminReportResult> {
    const res = await reportsRepository.generateReport(query);
    log.info("admin report generated", {
      type: query.type,
      format: query.format,
      total: res.pagination.total,
    });
    return res;
  },
};
