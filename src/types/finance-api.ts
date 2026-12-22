export const FINANCE_PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "UPI",
  "CARD",
  "CHEQUE",
  "OTHER",
] as const;

export type FinancePaymentMethodValue = (typeof FINANCE_PAYMENT_METHODS)[number];

export interface AdminBookingReceiptItem {
  id: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  amountInr: number;
  paymentMethod: string;
  paymentStatus: string;
  referenceCode: string | null;
  paidAt: string | null;
  notes: string | null;
  recordedBy: string | null;
  recordedByName?: string | null;
  reversedAt: string | null;
  reversedBy: string | null;
  reversedByName?: string | null;
  reversalReason: string | null;
  createdAt: string;
}

export interface AdminBookingFinanceRow {
  bookingId: string;
  referenceNumber: string;
  bookingModel: "CONSULTANCY" | "PACKAGE";
  status: string;
  fullName: string;
  eventDate: string;
  quotedAmountInr: number | null;
  establishedReceivableInr: number | null;
  establishedReceivableAt: string | null;
  establishedReceivableNotes: string | null;
  activeReceivedInr: number;
  reversedReceivedInr: number;
  outstandingInr: number | null; // null when receivable is not yet established
  receipts: AdminBookingReceiptItem[];
}

export interface AdminStaffPaymentItem {
  id: string;
  obligationId: string;
  staffProfileId: string;
  staffName: string;
  staffCode: string;
  amountInr: number;
  paymentMethod: FinancePaymentMethodValue;
  referenceCode: string | null;
  paidAt: string;
  notes: string | null;
  recordedBy: string;
  recordedByName?: string;
  reversedAt: string | null;
  reversedBy: string | null;
  reversedByName?: string | null;
  reversalReason: string | null;
  createdAt: string;
}

export interface AdminStaffObligationRow {
  id: string;
  staffProfileId: string;
  staffName: string;
  staffCode: string;
  staffIsActive: boolean;
  bookingId: string | null;
  bookingReference: string | null;
  amountInr: number;
  description: string;
  dueDate: string | null;
  activePaidInr: number;
  reversedPaidInr: number;
  outstandingInr: number;
  createdBy: string;
  createdByName?: string;
  createdAt: string;
  payments: AdminStaffPaymentItem[];
}

export interface AdminCommissionSettingItem {
  id: string;
  percentage: number;
  notes: string | null;
  changedBy: string;
  changedByName?: string;
  createdAt: string;
}

export interface AdminCommissionPaymentItem {
  id: string;
  commissionRecordId: string;
  amountInr: number;
  paymentMethod: FinancePaymentMethodValue;
  referenceCode: string | null;
  paidAt: string;
  notes: string | null;
  recordedBy: string;
  recordedByName?: string;
  reversedAt: string | null;
  reversedBy: string | null;
  reversedByName?: string | null;
  reversalReason: string | null;
  createdAt: string;
}

export interface AdminCommissionRecordRow {
  id: string;
  staffProfileId: string;
  staffName: string;
  staffCode: string;
  staffIsActive: boolean;
  bookingId: string | null;
  bookingReference: string | null;
  earningBasisInr: number;
  commissionPercent: number;
  commissionAmountInr: number;
  activePaidInr: number;
  reversedPaidInr: number;
  outstandingInr: number;
  notes: string | null;
  recordedBy: string;
  recordedByName?: string;
  reversedAt: string | null;
  reversedBy: string | null;
  reversedByName?: string | null;
  reversalReason: string | null;
  createdAt: string;
  payments: AdminCommissionPaymentItem[];
}

export interface AdminFinanceOverviewData {
  filter: {
    from: string | null;
    to: string | null;
  };
  summary: {
    quotedTotalInr: number;
    establishedReceivablesInr: number;
    customerReceiptsNetInr: number;
    customerReceiptsReversedInr: number;
    customerOutstandingInr: number;
    staffObligationsInr: number;
    staffPaymentsNetInr: number;
    staffPaymentsReversedInr: number;
    staffOutstandingInr: number;
    commissionEarnedInr: number;
    commissionPaidNetInr: number;
    commissionPaidReversedInr: number;
    commissionOutstandingInr: number;
  };
  currentGlobalCommissionSetting: AdminCommissionSettingItem | null;
  commissionSettingHistory: AdminCommissionSettingItem[];
  bookings: AdminBookingFinanceRow[];
  staffObligations: AdminStaffObligationRow[];
  commissionRecords: AdminCommissionRecordRow[];
  staffOptions: {
    id: string;
    code: string;
    displayName: string;
    isActive: boolean;
    commissionPercentOverride: number | null;
    internalSalaryInr?: number | null;
  }[];
  bookingOptions: {
    id: string;
    referenceNumber: string;
    fullName: string;
    eventDate: string;
  }[];
}

export const ADMIN_REPORT_TYPES = [
  "receipts",
  "booking-finance",
  "staff-payments",
  "commissions",
  "outstanding",
  "period-summary",
] as const;

export type AdminReportType = (typeof ADMIN_REPORT_TYPES)[number];

export interface AdminReportResult {
  type: AdminReportType;
  from: string | null;
  to: string | null;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  totals: Record<string, number>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
