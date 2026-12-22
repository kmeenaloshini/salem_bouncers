import { Prisma } from "@prisma/client";
import { addCalendarDays, buildIstDate, formatIstDateTime } from "@/lib/booking-interval";
import { formatAdminDisplayName, loadAdminNamesMap } from "@/server/auth/admin-guard";
import { prisma } from "@/server/db/prisma";
import type { AdminReportResult } from "@/types/finance-api";
import type { AdminReportQuery } from "./finance.admin.schema";
import { ACTIVE_RECEIPT_WHERE, REVERSED_RECEIPT_WHERE } from "./finance.repository";

const MAX_CSV_ROWS = 2000;

function istRangeWhere(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: buildIstDate(from, 0, 0, 0) } : {}),
    ...(to ? { lt: buildIstDate(addCalendarDays(to, 1), 0, 0, 0) } : {}),
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatReportCsv(report: AdminReportResult): string {
  const header = report.columns.map((c) => escapeCsvCell(c.label)).join(",");
  const lines = report.rows.map((row) =>
    report.columns.map((c) => escapeCsvCell(row[c.key])).join(","),
  );
  return [header, ...lines].join("\r\n");
}

export const reportsRepository = {
  async generateReport(query: AdminReportQuery): Promise<AdminReportResult> {
    const isCsv = query.format === "csv";
    const take = isCsv ? MAX_CSV_ROWS : query.pageSize;
    const skip = isCsv ? 0 : (query.page - 1) * query.pageSize;
    const paidAtRange = istRangeWhere(query.from, query.to);
    const createdAtRange = istRangeWhere(query.from, query.to);

    if (query.type === "receipts") {
      const where = paidAtRange ? { paidAt: paidAtRange } : undefined;
      const [rows, total, originalAgg, reversedAgg, activeAgg] = await prisma.$transaction([
        prisma.bookingPayment.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: {
            id: true,
            amountInr: true,
            paymentMethod: true,
            paymentStatus: true,
            referenceCode: true,
            paidAt: true,
            recordedBy: true,
            reversedAt: true,
            reversalReason: true,
            createdAt: true,
            booking: { select: { referenceNumber: true, fullName: true } },
          },
        }),
        prisma.bookingPayment.count({ where }),
        prisma.bookingPayment.aggregate({ where, _sum: { amountInr: true } }),
        prisma.bookingPayment.aggregate({
          where: { ...where, ...REVERSED_RECEIPT_WHERE },
          _sum: { amountInr: true },
        }),
        prisma.bookingPayment.aggregate({
          where: { ...where, ...ACTIVE_RECEIPT_WHERE },
          _sum: { amountInr: true },
        }),
      ]);

      const adminNamesById = await loadAdminNamesMap(rows.map((r) => r.recordedBy));

      return {
        type: "receipts",
        from: query.from ?? null,
        to: query.to ?? null,
        columns: [
          { key: "bookingReference", label: "Booking Ref" },
          { key: "customerName", label: "Customer" },
          { key: "amountInr", label: "Amount (INR)" },
          { key: "paymentMethod", label: "Method" },
          { key: "referenceCode", label: "Reference" },
          { key: "paidAt", label: "Payment Date (IST)" },
          { key: "status", label: "Status" },
          { key: "recordedBy", label: "Recorded By" },
        ],
        rows: rows.map((r) => ({
          bookingReference: r.booking.referenceNumber,
          customerName: r.booking.fullName,
          amountInr: r.amountInr,
          paymentMethod: r.paymentMethod,
          referenceCode: r.referenceCode ?? "",
          paidAt: r.paidAt ? formatIstDateTime(r.paidAt) : formatIstDateTime(r.createdAt),
          status: r.reversedAt
            ? `REVERSED (${r.reversalReason ?? ""})`
            : r.paymentStatus,
          recordedBy: formatAdminDisplayName(r.recordedBy, adminNamesById, "Admin"),
        })),
        totals: {
          originalTotalInr: originalAgg._sum.amountInr ?? 0,
          reversedTotalInr: reversedAgg._sum.amountInr ?? 0,
          netTotalInr: activeAgg._sum.amountInr ?? 0,
        },
        pagination: {
          page: isCsv ? 1 : query.page,
          pageSize: take,
          total,
          totalPages: Math.max(1, Math.ceil(total / take)),
        },
      };
    }

    if (query.type === "booking-finance") {
      const eventRange =
        query.from || query.to
          ? {
              ...(query.from ? { gte: new Date(`${query.from}T00:00:00.000Z`) } : {}),
              ...(query.to ? { lte: new Date(`${query.to}T00:00:00.000Z`) } : {}),
            }
          : undefined;
      const where = eventRange ? { eventDate: eventRange } : undefined;

      const [bookings, total] = await prisma.$transaction([
        prisma.booking.findMany({
          where,
          orderBy: { submittedAt: "desc" },
          skip,
          take,
          select: {
            referenceNumber: true,
            fullName: true,
            bookingModel: true,
            status: true,
            eventDate: true,
            quotedAmountInr: true,
            establishedReceivableInr: true,
            payments: { select: { amountInr: true, reversedAt: true, paymentStatus: true } },
          },
        }),
        prisma.booking.count({ where }),
      ]);

      let quotedTotal = 0;
      let establishedTotal = 0;
      let netReceivedTotal = 0;
      let outstandingTotal = 0;

      const mappedRows = bookings.map((b) => {
        const netReceived = b.payments
          .filter((p) => !p.reversedAt && p.paymentStatus === "RECEIVED")
          .reduce((acc, p) => acc + p.amountInr, 0);
        const outstanding =
          b.establishedReceivableInr !== null
            ? Math.max(0, b.establishedReceivableInr - netReceived)
            : null;
        quotedTotal += b.quotedAmountInr ?? 0;
        establishedTotal += b.establishedReceivableInr ?? 0;
        netReceivedTotal += netReceived;
        outstandingTotal += outstanding ?? 0;

        return {
          referenceNumber: b.referenceNumber,
          customerName: b.fullName,
          model: b.bookingModel,
          status: b.status,
          eventDate: b.eventDate.toISOString().slice(0, 10),
          quotedAmountInr: b.quotedAmountInr,
          establishedReceivableInr: b.establishedReceivableInr,
          netReceivedInr: netReceived,
          outstandingInr: outstanding,
        };
      });

      return {
        type: "booking-finance",
        from: query.from ?? null,
        to: query.to ?? null,
        columns: [
          { key: "referenceNumber", label: "Booking Ref" },
          { key: "customerName", label: "Customer" },
          { key: "model", label: "Model" },
          { key: "status", label: "Status" },
          { key: "eventDate", label: "Event Date" },
          { key: "quotedAmountInr", label: "Quoted (INR)" },
          { key: "establishedReceivableInr", label: "Established Receivable (INR)" },
          { key: "netReceivedInr", label: "Net Received (INR)" },
          { key: "outstandingInr", label: "Outstanding (INR)" },
        ],
        rows: mappedRows,
        totals: {
          pageQuotedInr: quotedTotal,
          pageEstablishedInr: establishedTotal,
          pageNetReceivedInr: netReceivedTotal,
          pageOutstandingInr: outstandingTotal,
        },
        pagination: {
          page: isCsv ? 1 : query.page,
          pageSize: take,
          total,
          totalPages: Math.max(1, Math.ceil(total / take)),
        },
      };
    }

    if (query.type === "staff-payments") {
      const where = paidAtRange ? { paidAt: paidAtRange } : undefined;
      const [rows, total, originalAgg, reversedAgg, activeAgg] = await prisma.$transaction([
        prisma.staffPayment.findMany({
          where,
          orderBy: { paidAt: "desc" },
          skip,
          take,
          select: {
            amountInr: true,
            paymentMethod: true,
            referenceCode: true,
            paidAt: true,
            recordedBy: true,
            reversedAt: true,
            reversalReason: true,
            staffProfile: { select: { code: true, displayName: true } },
            obligation: { select: { description: true, booking: { select: { referenceNumber: true } } } },
          },
        }),
        prisma.staffPayment.count({ where }),
        prisma.staffPayment.aggregate({ where, _sum: { amountInr: true } }),
        prisma.staffPayment.aggregate({
          where: { ...where, reversedAt: { not: null } },
          _sum: { amountInr: true },
        }),
        prisma.staffPayment.aggregate({
          where: { ...where, reversedAt: null },
          _sum: { amountInr: true },
        }),
      ]);

      return {
        type: "staff-payments",
        from: query.from ?? null,
        to: query.to ?? null,
        columns: [
          { key: "staffName", label: "Staff" },
          { key: "staffCode", label: "Code" },
          { key: "obligation", label: "Obligation" },
          { key: "bookingRef", label: "Booking Ref" },
          { key: "amountInr", label: "Amount (INR)" },
          { key: "paymentMethod", label: "Method" },
          { key: "referenceCode", label: "Reference" },
          { key: "paidAt", label: "Paid Date (IST)" },
          { key: "status", label: "Status" },
        ],
        rows: rows.map((r) => ({
          staffName: r.staffProfile.displayName,
          staffCode: r.staffProfile.code,
          obligation: r.obligation.description,
          bookingRef: r.obligation.booking?.referenceNumber ?? "",
          amountInr: r.amountInr,
          paymentMethod: r.paymentMethod,
          referenceCode: r.referenceCode ?? "",
          paidAt: formatIstDateTime(r.paidAt),
          status: r.reversedAt ? `REVERSED (${r.reversalReason ?? ""})` : "ACTIVE",
        })),
        totals: {
          originalTotalInr: originalAgg._sum.amountInr ?? 0,
          reversedTotalInr: reversedAgg._sum.amountInr ?? 0,
          netTotalInr: activeAgg._sum.amountInr ?? 0,
        },
        pagination: {
          page: isCsv ? 1 : query.page,
          pageSize: take,
          total,
          totalPages: Math.max(1, Math.ceil(total / take)),
        },
      };
    }

    if (query.type === "commissions") {
      const where = createdAtRange ? { createdAt: createdAtRange } : undefined;
      const [rows, total] = await prisma.$transaction([
        prisma.commissionRecord.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: {
            earningBasisInr: true,
            commissionPercent: true,
            commissionAmountInr: true,
            reversedAt: true,
            reversalReason: true,
            createdAt: true,
            staffProfile: { select: { code: true, displayName: true } },
            booking: { select: { referenceNumber: true } },
            payments: { select: { amountInr: true, reversedAt: true } },
          },
        }),
        prisma.commissionRecord.count({ where }),
      ]);

      let earnedTotal = 0;
      let paidNetTotal = 0;
      let reversedTotal = 0;

      const mapped = rows.map((r) => {
        const paidNet = r.payments
          .filter((p) => !p.reversedAt)
          .reduce((acc, p) => acc + p.amountInr, 0);
        const reversed = r.payments
          .filter((p) => p.reversedAt)
          .reduce((acc, p) => acc + p.amountInr, 0);
        const outstanding = r.reversedAt ? 0 : Math.max(0, r.commissionAmountInr - paidNet);

        if (!r.reversedAt) {
          earnedTotal += r.commissionAmountInr;
        }
        paidNetTotal += paidNet;
        reversedTotal += reversed;

        return {
          staffName: r.staffProfile.displayName,
          staffCode: r.staffProfile.code,
          bookingRef: r.booking?.referenceNumber ?? "",
          earningBasisInr: r.earningBasisInr,
          commissionPercent: Number(r.commissionPercent),
          commissionAmountInr: r.commissionAmountInr,
          paidNetInr: paidNet,
          outstandingInr: outstanding,
          status: r.reversedAt ? `REVERSED (${r.reversalReason ?? ""})` : "ACTIVE",
          recordedAt: formatIstDateTime(r.createdAt),
        };
      });

      return {
        type: "commissions",
        from: query.from ?? null,
        to: query.to ?? null,
        columns: [
          { key: "staffName", label: "Staff" },
          { key: "staffCode", label: "Code" },
          { key: "bookingRef", label: "Booking Ref" },
          { key: "earningBasisInr", label: "Earning Basis (INR)" },
          { key: "commissionPercent", label: "Rate (%)" },
          { key: "commissionAmountInr", label: "Commission Earned (INR)" },
          { key: "paidNetInr", label: "Net Paid (INR)" },
          { key: "outstandingInr", label: "Outstanding (INR)" },
          { key: "status", label: "Status" },
          { key: "recordedAt", label: "Recorded (IST)" },
        ],
        rows: mapped,
        totals: {
          pageEarnedInr: earnedTotal,
          pagePaidNetInr: paidNetTotal,
          pageReversedInr: reversedTotal,
          pageOutstandingInr: Math.max(0, earnedTotal - paidNetTotal),
        },
        pagination: {
          page: isCsv ? 1 : query.page,
          pageSize: take,
          total,
          totalPages: Math.max(1, Math.ceil(total / take)),
        },
      };
    }

    if (query.type === "outstanding") {
      type SqlOutstandingRow = {
        category: string;
        party: string;
        reference: string;
        obligationInr: number;
        settledInr: bigint;
        outstandingInr: bigint;
        totalCount: bigint;
        totalOutstandingInr: bigint;
      };

      const rows = await prisma.$queryRaw<SqlOutstandingRow[]>(Prisma.sql`
        WITH all_outstanding AS (
          SELECT
            'Customer Receivable'::text AS "category",
            b."fullName"::text AS "party",
            b."referenceNumber"::text AS "reference",
            b."establishedReceivableInr" AS "obligationInr",
            COALESCE(SUM(bp."amountInr") FILTER (WHERE bp."reversedAt" IS NULL AND bp."paymentStatus" = 'RECEIVED'), 0)::bigint AS "settledInr",
            GREATEST(0, b."establishedReceivableInr" - COALESCE(SUM(bp."amountInr") FILTER (WHERE bp."reversedAt" IS NULL AND bp."paymentStatus" = 'RECEIVED'), 0))::bigint AS "outstandingInr",
            b."submittedAt" AS "sortAt"
          FROM "Booking" b
          LEFT JOIN "BookingPayment" bp ON bp."bookingId" = b."id"
          WHERE b."establishedReceivableInr" IS NOT NULL
          GROUP BY b."id"

          UNION ALL

          SELECT
            'Staff Obligation'::text AS "category",
            sp."displayName"::text AS "party",
            ob."description"::text AS "reference",
            ob."amountInr" AS "obligationInr",
            COALESCE(SUM(p."amountInr") FILTER (WHERE p."reversedAt" IS NULL), 0)::bigint AS "settledInr",
            GREATEST(0, ob."amountInr" - COALESCE(SUM(p."amountInr") FILTER (WHERE p."reversedAt" IS NULL), 0))::bigint AS "outstandingInr",
            ob."createdAt" AS "sortAt"
          FROM "StaffPaymentObligation" ob
          JOIN "StaffProfile" sp ON sp."id" = ob."staffProfileId"
          LEFT JOIN "StaffPayment" p ON p."obligationId" = ob."id"
          GROUP BY ob."id", sp."displayName"

          UNION ALL

          SELECT
            'Consultancy Commission'::text AS "category",
            sp."displayName"::text AS "party",
            ('Commission ₹' || cr."commissionAmountInr"::text) AS "reference",
            cr."commissionAmountInr" AS "obligationInr",
            COALESCE(SUM(cp."amountInr") FILTER (WHERE cp."reversedAt" IS NULL), 0)::bigint AS "settledInr",
            GREATEST(0, cr."commissionAmountInr" - COALESCE(SUM(cp."amountInr") FILTER (WHERE cp."reversedAt" IS NULL), 0))::bigint AS "outstandingInr",
            cr."createdAt" AS "sortAt"
          FROM "CommissionRecord" cr
          JOIN "StaffProfile" sp ON sp."id" = cr."staffProfileId"
          LEFT JOIN "CommissionPayment" cp ON cp."commissionRecordId" = cr."id"
          WHERE cr."reversedAt" IS NULL
          GROUP BY cr."id", sp."displayName"
        ),
        only_due AS (
          SELECT * FROM all_outstanding WHERE "outstandingInr" > 0
        )
        SELECT
          "category",
          "party",
          "reference",
          "obligationInr",
          "settledInr",
          "outstandingInr",
          COUNT(*) OVER()::bigint AS "totalCount",
          COALESCE(SUM("outstandingInr") OVER(), 0)::bigint AS "totalOutstandingInr"
        FROM only_due
        ORDER BY "sortAt" DESC
        LIMIT ${take}::int
        OFFSET ${skip}::int
      `);

      const total = Number(rows[0]?.totalCount ?? 0);
      const totalOutstandingInr = Number(rows[0]?.totalOutstandingInr ?? 0);

      return {
        type: "outstanding",
        from: query.from ?? null,
        to: query.to ?? null,
        columns: [
          { key: "category", label: "Category" },
          { key: "party", label: "Customer / Staff" },
          { key: "reference", label: "Reference / Description" },
          { key: "obligationInr", label: "Obligation (INR)" },
          { key: "settledInr", label: "Settled (INR)" },
          { key: "outstandingInr", label: "Outstanding (INR)" },
        ],
        rows: rows.map((r) => ({
          category: r.category,
          party: r.party,
          reference: r.reference,
          obligationInr: r.obligationInr,
          settledInr: Number(r.settledInr),
          outstandingInr: Number(r.outstandingInr),
        })),
        totals: {
          totalOutstandingInr,
        },
        pagination: {
          page: isCsv ? 1 : query.page,
          pageSize: take,
          total,
          totalPages: Math.max(1, Math.ceil(total / take)),
        },
      };
    }

    // period-summary
    const [
      receiptNet,
      receiptRev,
      staffNet,
      staffRev,
      commEarned,
      commNet,
      commRev,
    ] = await prisma.$transaction([
      prisma.bookingPayment.aggregate({
        where: { ...ACTIVE_RECEIPT_WHERE, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
      prisma.bookingPayment.aggregate({
        where: { ...REVERSED_RECEIPT_WHERE, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
      prisma.staffPayment.aggregate({
        where: { reversedAt: null, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
      prisma.staffPayment.aggregate({
        where: { reversedAt: { not: null }, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
      prisma.commissionRecord.aggregate({
        where: {
          reversedAt: null,
          ...(createdAtRange ? { createdAt: createdAtRange } : {}),
        },
        _sum: { commissionAmountInr: true },
        _count: { _all: true },
      }),
      prisma.commissionPayment.aggregate({
        where: { reversedAt: null, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
      prisma.commissionPayment.aggregate({
        where: { reversedAt: { not: null }, ...(paidAtRange ? { paidAt: paidAtRange } : {}) },
        _sum: { amountInr: true },
        _count: { _all: true },
      }),
    ]);

    const summaryRows = [
      {
        metric: "Customer Receipts",
        activeCount: receiptNet._count._all,
        netInr: receiptNet._sum.amountInr ?? 0,
        reversedInr: receiptRev._sum.amountInr ?? 0,
        originalInr: (receiptNet._sum.amountInr ?? 0) + (receiptRev._sum.amountInr ?? 0),
      },
      {
        metric: "Staff Payments",
        activeCount: staffNet._count._all,
        netInr: staffNet._sum.amountInr ?? 0,
        reversedInr: staffRev._sum.amountInr ?? 0,
        originalInr: (staffNet._sum.amountInr ?? 0) + (staffRev._sum.amountInr ?? 0),
      },
      {
        metric: "Consultancy Commission Earned",
        activeCount: commEarned._count._all,
        netInr: commEarned._sum.commissionAmountInr ?? 0,
        reversedInr: 0,
        originalInr: commEarned._sum.commissionAmountInr ?? 0,
      },
      {
        metric: "Consultancy Commission Paid",
        activeCount: commNet._count._all,
        netInr: commNet._sum.amountInr ?? 0,
        reversedInr: commRev._sum.amountInr ?? 0,
        originalInr: (commNet._sum.amountInr ?? 0) + (commRev._sum.amountInr ?? 0),
      },
    ];

    return {
      type: "period-summary",
      from: query.from ?? null,
      to: query.to ?? null,
      columns: [
        { key: "metric", label: "Metric" },
        { key: "activeCount", label: "Active Records" },
        { key: "originalInr", label: "Original Total (INR)" },
        { key: "reversedInr", label: "Reversed (INR)" },
        { key: "netInr", label: "Net Total (INR)" },
      ],
      rows: summaryRows,
      totals: {
        customerReceiptsNetInr: receiptNet._sum.amountInr ?? 0,
        staffPaymentsNetInr: staffNet._sum.amountInr ?? 0,
        commissionEarnedInr: commEarned._sum.commissionAmountInr ?? 0,
        commissionPaidNetInr: commNet._sum.amountInr ?? 0,
      },
      pagination: {
        page: 1,
        pageSize: summaryRows.length,
        total: summaryRows.length,
        totalPages: 1,
      },
    };
  },
};
