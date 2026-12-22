import { BOOKING_STATUSES } from "@/lib/booking-constants";
import type { EnquiryStatusValue } from "@/lib/enquiry-constants";
import { FINANCE_PAYMENT_METHODS } from "@/types/finance-api";

/**
 * Types and constants for the Admin Reports analytics API (GET /api/admin/reports/analytics).
 * Client-safe: no server imports. All money values are whole INR integers.
 */

export const REPORT_GRANULARITIES = ["day", "week", "month", "year"] as const;
export type ReportGranularity = (typeof REPORT_GRANULARITIES)[number];

/** "booked" = date the booking was submitted, "event" = the event date. */
export const REPORT_DATE_BASES = ["booked", "event"] as const;
export type ReportDateBasis = (typeof REPORT_DATE_BASES)[number];

export const REPORT_BOOKING_STATUSES = BOOKING_STATUSES;
export type ReportBookingStatus = (typeof REPORT_BOOKING_STATUSES)[number];

/**
 * Settlement state of a booking, derived from its established receivable and its active receipts:
 * NOT_BILLED = no receivable established yet, UNPAID = nothing received, PARTIAL, PAID.
 */
export const REPORT_PAYMENT_STATUSES = ["NOT_BILLED", "UNPAID", "PARTIAL", "PAID"] as const;
export type ReportPaymentStatus = (typeof REPORT_PAYMENT_STATUSES)[number];

export const REPORT_PAYMENT_METHODS = FINANCE_PAYMENT_METHODS;

export const REPORT_PAYMENT_STATUS_LABELS: Record<ReportPaymentStatus, string> = {
  NOT_BILLED: "Not billed yet",
  UNPAID: "Unpaid",
  PARTIAL: "Partially paid",
  PAID: "Fully paid",
};

export const REPORT_PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

export interface ReportsAnalyticsFilters {
  /** Inclusive IST calendar dates (YYYY-MM-DD). */
  from: string;
  to: string;
  granularity: ReportGranularity;
  dateBasis: ReportDateBasis;
  staffId: string | null;
  bookingStatus: ReportBookingStatus | null;
  paymentStatus: ReportPaymentStatus | null;
  paymentMethod: string | null;
}

export interface ReportGrowth {
  current: number;
  previous: number;
  /** Percentage change vs the previous period; null when the previous value is 0. */
  changePct: number | null;
}

export interface ReportStaffRow {
  id: string;
  code: string;
  name: string;
  category: string;
  isActive: boolean;
  joinedAt: string;
  assignedBookings: number;
  completedBookings: number;
  replacedAssignments: number;
  paymentObligationsInr: number;
  paymentsPaidInPeriodInr: number;
  paymentsPendingInr: number;
  commissionGeneratedInr: number;
  commissionPaidToDateInr: number;
  commissionPendingInr: number;
  commissionPaidInPeriodInr: number;
}

export interface ReportsAnalyticsResult {
  generatedAt: string;
  timezone: "Asia/Kolkata";
  filters: ReportsAnalyticsFilters;
  previousPeriod: { from: string; to: string };
  filterOptions: {
    staff: { id: string; code: string; displayName: string; isActive: boolean }[];
  };

  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    byStatus: Record<ReportBookingStatus, number>;
    byModel: { CONSULTANCY: number; PACKAGE: number };
    trend: {
      bucket: string;
      total: number;
      pending: number;
      confirmed: number;
      completed: number;
      cancelled: number;
    }[];
  };

  enquiries: {
    total: number;
    /** One count per real EnquiryStatus value (see prisma/schema.prisma and src/lib/enquiry-constants.ts). */
    new: number;
    inProgress: number;
    contacted: number;
    resolved: number;
    closed: number;
    spam: number;
    /** Enquiries excluding spam: the denominator of the resolution rate. */
    qualified: number;
    /** RESOLVED ÷ qualified, as a percentage (1 decimal); null when there are no qualified enquiries. */
    resolutionRatePct: number | null;
    byStatus: Record<EnquiryStatusValue, number>;
    trend: { bucket: string; total: number; resolved: number }[];
  };

  staff: {
    total: number;
    active: number;
    inactive: number;
    newlyJoined: number;
    rows: ReportStaffRow[];
    rowsTruncated: boolean;
  };

  revenue: {
    /** Cash actually received in the period (active receipts, cancelled bookings excluded). */
    collectedInr: number;
    collectedCount: number;
    /** Active receipts sitting on cancelled bookings: not counted as revenue, shown for review. */
    heldOnCancelledInr: number;
    /** Receipts reversed in the period (not counted anywhere). */
    reversedInr: number;
    reversedCount: number;
    /** Bookings made in the period (non-cancelled): established receivable vs received vs outstanding. */
    bookingValueInr: number;
    quotedInr: number;
    receivedToDateInr: number;
    outstandingInr: number;
    todayInr: number;
    thisWeekInr: number;
    thisMonthInr: number;
    thisYearInr: number;
    paymentStatusBreakdown: {
      status: ReportPaymentStatus;
      bookings: number;
      billedInr: number;
      receivedInr: number;
      outstandingInr: number;
    }[];
    methodBreakdown: { method: string; amountInr: number; count: number; sharePct: number }[];
    trend: { bucket: string; collectedInr: number }[];
  };

  commission: {
    generatedInr: number;
    generatedCount: number;
    paidToDateInr: number;
    pendingInr: number;
    paidInPeriodInr: number;
    reversedRecordsInr: number;
    monthly: { bucket: string; generatedInr: number; paidInr: number }[];
  };

  staffPayments: {
    obligationsInr: number;
    obligationsCount: number;
    paidToDateInr: number;
    pendingInr: number;
    overdueInr: number;
    overdueCount: number;
    paidInPeriodInr: number;
    paidInPeriodCount: number;
    reversedInPeriodInr: number;
    monthly: { bucket: string; obligationsInr: number; paidInr: number }[];
  };

  profitLoss: {
    cash: {
      revenueInr: number;
      staffPaymentsInr: number;
      commissionPaidInr: number;
      expensesInr: number;
      netInr: number;
      marginPct: number | null;
    };
    accrual: {
      bookingValueInr: number;
      staffObligationsInr: number;
      commissionGeneratedInr: number;
      expensesInr: number;
      netInr: number;
    };
    outstanding: { receivableInr: number; staffPayableInr: number; commissionPayableInr: number };
    trend: { bucket: string; revenueInr: number; expensesInr: number; netInr: number }[];
  };

  comparison: {
    bookings: ReportGrowth;
    enquiries: ReportGrowth;
    bookingValue: ReportGrowth;
    revenue: ReportGrowth;
    expenses: ReportGrowth;
    netCash: ReportGrowth;
  };

  services: {
    topServices: { serviceId: string; name: string; bookings: number }[];
    topPackages: { packageId: string; name: string; bookings: number; units: number }[];
  };

  monthly: {
    rows: {
      bucket: string;
      bookings: number;
      completed: number;
      cancelled: number;
      enquiries: number;
      revenueInr: number;
      staffPaymentsInr: number;
      commissionPaidInr: number;
      netInr: number;
    }[];
    truncated: boolean;
  };
}