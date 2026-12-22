import { Prisma } from "@prisma/client";
import { ENQUIRY_STATUSES, type EnquiryStatusValue } from "@/lib/enquiry-constants";
import { prisma } from "@/server/db/prisma";
import {
  REPORT_BOOKING_STATUSES,
  REPORT_PAYMENT_STATUSES,
  type ReportBookingStatus,
  type ReportGrowth,
  type ReportPaymentStatus,
  type ReportsAnalyticsResult,
  type ReportStaffRow,
} from "@/types/reports-api";
import { estimateBucketCount, type ResolvedAnalyticsQuery } from "./reports.analytics.schema";
import { buildAnalyticsQueries, MONTHLY_ROW_LIMIT, STAFF_ROW_LIMIT } from "./reports.analytics.sql";

type Row = Record<string, unknown>;

/** PostgreSQL bigint/numeric arrive as BigInt, string or number depending on the driver. */
function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function str(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function growth(current: number, previous: number): ReportGrowth {
  return {
    current,
    previous,
    changePct: previous === 0 ? null : round1(((current - previous) / Math.abs(previous)) * 100),
  };
}

function first(rows: Row[] | undefined): Row {
  return rows?.[0] ?? {};
}

export const reportsAnalyticsRepository = {
  async getAnalytics(q: ResolvedAnalyticsQuery): Promise<ReportsAnalyticsResult> {
    const sql = buildAnalyticsQueries(q);

    // One RepeatableRead transaction = one consistent snapshot, so the cards, charts and tables
    // always reconcile even if a payment is recorded while the report is being generated.
    const results = (await prisma.$transaction(
      [
        prisma.$queryRaw(sql.staffOptions),
        prisma.$queryRaw(sql.bookingsByStatus),
        prisma.$queryRaw(sql.bookingTrend),
        prisma.$queryRaw(sql.enquiryStatus),
        prisma.$queryRaw(sql.enquiryTrend),
        prisma.$queryRaw(sql.staffSummary),
        prisma.$queryRaw(sql.staffRows),
        prisma.$queryRaw(sql.revenueSummary),
        prisma.$queryRaw(sql.bookingValue),
        prisma.$queryRaw(sql.paymentStatusBreakdown),
        prisma.$queryRaw(sql.methodBreakdown),
        prisma.$queryRaw(sql.financeTrend),
        prisma.$queryRaw(sql.comparison),
        prisma.$queryRaw(sql.services),
        prisma.$queryRaw(sql.packages),
        prisma.$queryRaw(sql.commissionSummary),
        prisma.$queryRaw(sql.staffPaymentSummary),
        prisma.$queryRaw(sql.monthly),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )) as Row[][];

    const [
      staffOptionRows,
      bookingStatusRows,
      bookingTrendRows,
      enquiryStatusRows,
      enquiryTrendRows,
      staffSummaryRows,
      staffRowRows,
      revenueRows,
      bookingValueRows,
      paymentStatusRows,
      methodRows,
      financeTrendRows,
      comparisonRows,
      serviceRows,
      packageRows,
      commissionRows,
      staffPaymentRows,
      monthlyRows,
    ] = results;

    // ---------------- bookings ----------------
    const byStatus = Object.fromEntries(REPORT_BOOKING_STATUSES.map((s) => [s, 0])) as Record<
      ReportBookingStatus,
      number
    >;
    const byModel = { CONSULTANCY: 0, PACKAGE: 0 };
    for (const r of bookingStatusRows) {
      const status = str(r.status) as ReportBookingStatus;
      const model = str(r.model) as keyof typeof byModel;
      const n = num(r.n);
      if (status in byStatus) byStatus[status] += n;
      if (model in byModel) byModel[model] += n;
    }
    const totalBookings = REPORT_BOOKING_STATUSES.reduce((acc, s) => acc + byStatus[s], 0);

    // ---------------- enquiries ----------------
    // Keys come from the same list the Admin Enquiries module uses (it mirrors the Prisma EnquiryStatus enum).
    const enquiryByStatus = Object.fromEntries(ENQUIRY_STATUSES.map((s) => [s, 0])) as Record<EnquiryStatusValue, number>;
    let totalEnquiries = 0;
    for (const r of enquiryStatusRows) {
      const status = str(r.status);
      const n = num(r.n);
      if (status in enquiryByStatus) enquiryByStatus[status as EnquiryStatusValue] += n;
      totalEnquiries += n;
    }
    const qualified = totalEnquiries - enquiryByStatus.SPAM;

    // ---------------- staff ----------------
    const staffSummary = first(staffSummaryRows);
    const allStaffRows = staffRowRows.map(
      (r): ReportStaffRow => ({
        id: str(r.id),
        code: str(r.code),
        name: str(r.name),
        category: str(r.category),
        isActive: Boolean(r.is_active),
        joinedAt: str(r.joined_at),
        assignedBookings: num(r.assigned),
        completedBookings: num(r.completed),
        replacedAssignments: num(r.replaced),
        paymentObligationsInr: num(r.obligations),
        paymentsPaidInPeriodInr: num(r.paid_in_period),
        paymentsPendingInr: num(r.payments_pending),
        commissionGeneratedInr: num(r.commission_generated),
        commissionPaidToDateInr: num(r.commission_paid_to_date),
        commissionPendingInr: num(r.commission_pending),
        commissionPaidInPeriodInr: num(r.commission_paid_in_period),
      }),
    );
    const rowsTruncated = allStaffRows.length > STAFF_ROW_LIMIT;
    const staffRows = rowsTruncated ? allStaffRows.slice(0, STAFF_ROW_LIMIT) : allStaffRows;

    // ---------------- revenue ----------------
    const rev = first(revenueRows);
    const bv = first(bookingValueRows);
    const collectedInr = num(rev.collected);

    const methodBreakdown = methodRows.map((r) => ({
      method: str(r.method),
      amountInr: num(r.amount),
      count: num(r.n),
      sharePct: collectedInr > 0 ? round1((num(r.amount) / collectedInr) * 100) : 0,
    }));

    const paymentStatusBreakdown = REPORT_PAYMENT_STATUSES.map((status: ReportPaymentStatus) => {
      const r = paymentStatusRows.find((x) => str(x.status) === status);
      return {
        status,
        bookings: num(r?.bookings),
        billedInr: num(r?.billed),
        receivedInr: num(r?.received),
        outstandingInr: num(r?.outstanding),
      };
    });

    // ---------------- commission / staff payments ----------------
    const com = first(commissionRows);
    const spm = first(staffPaymentRows);
    const monthlyAll = monthlyRows.map((r) => ({
      bucket: str(r.bucket),
      bookings: num(r.bookings),
      completed: num(r.completed),
      cancelled: num(r.cancelled),
      enquiries: num(r.enquiries),
      revenueInr: num(r.revenue),
      staffPaymentsInr: num(r.staff_paid),
      commissionPaidInr: num(r.commission_paid),
      commissionGeneratedInr: num(r.commission_generated),
      obligationsInr: num(r.obligations),
    }));

    // ---------------- profit & loss ----------------
    const trend = financeTrendRows.map((r) => {
      const revenueInr = num(r.revenue);
      const expensesInr = num(r.staff_paid) + num(r.commission_paid);
      return {
        bucket: str(r.bucket),
        revenueInr,
        expensesInr,
        netInr: revenueInr - expensesInr,
      };
    });

    const staffPaidInPeriod = num(spm.paid_in_period);
    const commissionPaidInPeriod = num(com.paid_in_period);
    const cashExpenses = staffPaidInPeriod + commissionPaidInPeriod;
    const cashNet = collectedInr - cashExpenses;

    const accrualExpenses = num(spm.obligations) + num(com.generated);

    const cmp = first(comparisonRows);
    const expensesCur = num(cmp.staff_cur) + num(cmp.commission_cur);
    const expensesPrev = num(cmp.staff_prev) + num(cmp.commission_prev);

    return {
      generatedAt: new Date().toISOString(),
      timezone: "Asia/Kolkata",
      filters: q.filters,
      previousPeriod: { from: q.prevFrom, to: q.prevTo },
      filterOptions: {
        staff: staffOptionRows.map((r) => ({
          id: str(r.id),
          code: str(r.code),
          displayName: str(r.name),
          isActive: Boolean(r.is_active),
        })),
      },

      bookings: {
        total: totalBookings,
        pending: byStatus.PENDING + byStatus.UNDER_REVIEW + byStatus.QUOTATION_SHARED,
        confirmed: byStatus.CONFIRMED + byStatus.STAFF_ASSIGNED,
        completed: byStatus.COMPLETED,
        cancelled: byStatus.CANCELLED,
        byStatus,
        byModel,
        trend: bookingTrendRows.map((r) => ({
          bucket: str(r.bucket),
          total: num(r.total),
          pending: num(r.pending),
          confirmed: num(r.confirmed),
          completed: num(r.completed),
          cancelled: num(r.cancelled),
        })),
      },

      enquiries: {
        total: totalEnquiries,
        new: enquiryByStatus.NEW,
        inProgress: enquiryByStatus.IN_PROGRESS,
        contacted: enquiryByStatus.CONTACTED,
        resolved: enquiryByStatus.RESOLVED,
        closed: enquiryByStatus.CLOSED,
        spam: enquiryByStatus.SPAM,
        qualified,
        resolutionRatePct: qualified > 0 ? round1((enquiryByStatus.RESOLVED / qualified) * 100) : null,
        byStatus: enquiryByStatus,
        trend: enquiryTrendRows.map((r) => ({
          bucket: str(r.bucket),
          total: num(r.total),
          resolved: num(r.resolved),
        })),
      },

      staff: {
        total: num(staffSummary.total),
        active: num(staffSummary.active),
        inactive: num(staffSummary.inactive),
        newlyJoined: num(staffSummary.newly_joined),
        rows: staffRows,
        rowsTruncated,
      },

      revenue: {
        collectedInr,
        collectedCount: num(rev.collected_count),
        heldOnCancelledInr: num(rev.held_on_cancelled),
        reversedInr: num(rev.reversed),
        reversedCount: num(rev.reversed_count),
        bookingValueInr: num(bv.billed),
        quotedInr: num(bv.quoted),
        receivedToDateInr: num(bv.received),
        outstandingInr: num(bv.outstanding),
        todayInr: num(rev.today),
        thisWeekInr: num(rev.week),
        thisMonthInr: num(rev.month),
        thisYearInr: num(rev.year),
        paymentStatusBreakdown,
        methodBreakdown,
        trend: trend.map((t) => ({ bucket: t.bucket, collectedInr: t.revenueInr })),
      },

      commission: {
        generatedInr: num(com.generated),
        generatedCount: num(com.generated_count),
        paidToDateInr: num(com.paid_to_date),
        pendingInr: num(com.pending),
        paidInPeriodInr: commissionPaidInPeriod,
        reversedRecordsInr: num(com.reversed_records),
        monthly: monthlyAll.map((m) => ({
          bucket: m.bucket,
          generatedInr: m.commissionGeneratedInr,
          paidInr: m.commissionPaidInr,
        })),
      },

      staffPayments: {
        obligationsInr: num(spm.obligations),
        obligationsCount: num(spm.obligations_count),
        paidToDateInr: num(spm.paid_to_date),
        pendingInr: num(spm.pending),
        overdueInr: num(spm.overdue),
        overdueCount: num(spm.overdue_count),
        paidInPeriodInr: staffPaidInPeriod,
        paidInPeriodCount: num(spm.paid_in_period_count),
        reversedInPeriodInr: num(spm.reversed_in_period),
        monthly: monthlyAll.map((m) => ({
          bucket: m.bucket,
          obligationsInr: m.obligationsInr,
          paidInr: m.staffPaymentsInr,
        })),
      },

      profitLoss: {
        cash: {
          revenueInr: collectedInr,
          staffPaymentsInr: staffPaidInPeriod,
          commissionPaidInr: commissionPaidInPeriod,
          expensesInr: cashExpenses,
          netInr: cashNet,
          marginPct: collectedInr > 0 ? round1((cashNet / collectedInr) * 100) : null,
        },
        accrual: {
          bookingValueInr: num(bv.billed),
          staffObligationsInr: num(spm.obligations),
          commissionGeneratedInr: num(com.generated),
          expensesInr: accrualExpenses,
          netInr: num(bv.billed) - accrualExpenses,
        },
        outstanding: {
          receivableInr: num(bv.outstanding),
          staffPayableInr: num(spm.pending),
          commissionPayableInr: num(com.pending),
        },
        trend,
      },

      comparison: {
        bookings: growth(num(cmp.bookings_cur), num(cmp.bookings_prev)),
        enquiries: growth(num(cmp.enquiries_cur), num(cmp.enquiries_prev)),
        bookingValue: growth(num(cmp.value_cur), num(cmp.value_prev)),
        revenue: growth(num(cmp.revenue_cur), num(cmp.revenue_prev)),
        expenses: growth(expensesCur, expensesPrev),
        netCash: growth(num(cmp.revenue_cur) - expensesCur, num(cmp.revenue_prev) - expensesPrev),
      },

      services: {
        topServices: serviceRows.map((r) => ({
          serviceId: str(r.id),
          name: str(r.name),
          bookings: num(r.bookings),
        })),
        topPackages: packageRows.map((r) => ({
          packageId: str(r.id),
          name: str(r.name),
          bookings: num(r.bookings),
          units: num(r.units),
        })),
      },

      monthly: {
        rows: monthlyAll.map((m) => ({
          bucket: m.bucket,
          bookings: m.bookings,
          completed: m.completed,
          cancelled: m.cancelled,
          enquiries: m.enquiries,
          revenueInr: m.revenueInr,
          staffPaymentsInr: m.staffPaymentsInr,
          commissionPaidInr: m.commissionPaidInr,
          netInr: m.revenueInr - m.staffPaymentsInr - m.commissionPaidInr,
        })),
        truncated: estimateBucketCount(q.filters.from, q.filters.to, "month") > MONTHLY_ROW_LIMIT,
      },
    };
  },
};