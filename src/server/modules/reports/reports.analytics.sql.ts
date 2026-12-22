import { Prisma } from "@prisma/client";
import { REPORT_GRANULARITIES, type ReportGranularity } from "@/types/reports-api";
import type { ResolvedAnalyticsQuery } from "./reports.analytics.schema";

/**
 * SQL for the Reports analytics. Every figure is computed in PostgreSQL from the existing
 * module tables (no report-specific tables, no stored totals).
 *
 * Definitions (single source of truth, shared by every section so numbers reconcile):
 *  - Booking date           : Booking.submittedAt ("booked") or Booking.eventDate at IST midnight ("event").
 *  - Received (booking)     : active receipts = BookingPayment with reversedAt IS NULL and paymentStatus = 'RECEIVED'.
 *  - Collected revenue      : active receipts on NON-cancelled bookings, dated by paidAt (falls back to createdAt).
 *  - Booking value          : Booking.establishedReceivableInr of NON-cancelled bookings.
 *  - Outstanding receivable : booking value - received, never below 0, NON-cancelled bookings only.
 *  - Staff payments paid    : StaffPayment with reversedAt IS NULL, dated by paidAt.
 *  - Commission generated   : CommissionRecord with reversedAt IS NULL (amount frozen when the record was created).
 *  - Commission paid        : CommissionPayment with reversedAt IS NULL, dated by paidAt.
 *  - Enquiries              : counted by Enquiry.submittedAt and grouped by the real EnquiryStatus enum value
 *                             (NEW, IN_PROGRESS, CONTACTED, RESOLVED, CLOSED, SPAM), exactly as the Admin Enquiries
 *                             module stores them. No status is derived or invented.
 *
 * Values interpolated into SQL are always bound parameters, except the date_trunc unit which is
 * re-validated against a fixed whitelist before being inlined.
 */

const IST = "Asia/Kolkata";

function unitLiteral(unit: ReportGranularity): Prisma.Sql {
  if (!(REPORT_GRANULARITIES as readonly string[]).includes(unit)) {
    throw new Error(`Unsupported report granularity: ${String(unit)}`);
  }
  return Prisma.raw(`'${unit}'`);
}

function winOn(column: string, from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`${Prisma.raw(column)} >= ${from}::timestamptz AND ${Prisma.raw(column)} < ${to}::timestamptz`;
}

function bookingTsColumn(q: ResolvedAnalyticsQuery): string {
  return q.filters.dateBasis === "event" ? "event_at" : "booked_at";
}

/**
 * Shared CTEs. Unreferenced CTEs are never executed by PostgreSQL, so every query can include
 * the whole set.
 *  bk/bkp/bkf : bookings with received total and derived payment status, after the staff /
 *               booking-status / payment-status filters (NO date window; consumers add it).
 *  cash       : booking receipts of the filtered bookings (+ payment-method filter).
 *  spay/cpay  : staff payments and commission payments (+ staff and payment-method filters).
 */
export function sharedCtes(q: ResolvedAnalyticsQuery): Prisma.Sql {
  const f = q.filters;
  const bookingStaff = f.staffId
    ? Prisma.sql`AND EXISTS (
        SELECT 1 FROM "BookingAssignment" ba
        WHERE ba."bookingId" = b."id" AND ba."staffProfileId" = ${f.staffId}::uuid AND ba."status" = 'ACTIVE')`
    : Prisma.empty;
  const bookingStatus = f.bookingStatus ? Prisma.sql`AND b."status"::text = ${f.bookingStatus}` : Prisma.empty;
  const payStatus = f.paymentStatus ? Prisma.sql`AND pay_status = ${f.paymentStatus}` : Prisma.empty;
  const cashMethod = f.paymentMethod ? Prisma.sql`AND p."paymentMethod" = ${f.paymentMethod}` : Prisma.empty;
  const spayStaff = f.staffId ? Prisma.sql`AND sp."staffProfileId" = ${f.staffId}::uuid` : Prisma.empty;
  const spayMethod = f.paymentMethod ? Prisma.sql`AND sp."paymentMethod"::text = ${f.paymentMethod}` : Prisma.empty;
  const cpayStaff = f.staffId ? Prisma.sql`AND cr."staffProfileId" = ${f.staffId}::uuid` : Prisma.empty;
  const cpayMethod = f.paymentMethod ? Prisma.sql`AND cp."paymentMethod"::text = ${f.paymentMethod}` : Prisma.empty;

  return Prisma.sql`
    bk AS (
      SELECT b."id", b."status"::text AS status, b."bookingModel"::text AS model,
             b."quotedAmountInr" AS quoted, b."establishedReceivableInr" AS billed,
             b."submittedAt" AS booked_at,
             (b."eventDate"::timestamp AT TIME ZONE ${IST}) AS event_at,
             COALESCE(rc.total, 0)::bigint AS received
      FROM "Booking" b
      LEFT JOIN LATERAL (
        SELECT SUM(p."amountInr") AS total FROM "BookingPayment" p
        WHERE p."bookingId" = b."id" AND p."reversedAt" IS NULL AND p."paymentStatus" = 'RECEIVED'
      ) rc ON TRUE
      WHERE TRUE ${bookingStaff} ${bookingStatus}
    ),
    bkp AS (
      SELECT bk.*,
             CASE
               WHEN bk.billed IS NULL THEN 'NOT_BILLED'
               WHEN bk.received = 0 THEN 'UNPAID'
               WHEN bk.received < bk.billed THEN 'PARTIAL'
               ELSE 'PAID'
             END AS pay_status
      FROM bk
    ),
    bkf AS (SELECT * FROM bkp WHERE TRUE ${payStatus}),
    cash AS (
      SELECT p."amountInr" AS amt, p."paymentMethod" AS method,
             COALESCE(p."paidAt", p."createdAt") AS at, f.status AS bstatus,
             (p."reversedAt" IS NULL AND p."paymentStatus" = 'RECEIVED') AS active,
             (p."reversedAt" IS NOT NULL OR p."paymentStatus" = 'REVERSED') AS reversed
      FROM "BookingPayment" p
      JOIN bkf f ON f.id = p."bookingId"
      WHERE TRUE ${cashMethod}
    ),
    spay AS (
      SELECT sp."amountInr" AS amt, sp."paidAt" AS at, sp."staffProfileId" AS sid,
             (sp."reversedAt" IS NULL) AS active
      FROM "StaffPayment" sp
      WHERE TRUE ${spayStaff} ${spayMethod}
    ),
    cpay AS (
      SELECT cp."amountInr" AS amt, cp."paidAt" AS at, cr."staffProfileId" AS sid,
             (cp."reversedAt" IS NULL) AS active
      FROM "CommissionPayment" cp
      JOIN "CommissionRecord" cr ON cr."id" = cp."commissionRecordId"
      WHERE TRUE ${cpayStaff} ${cpayMethod}
    )
  `;
}

/** Gap-filled list of IST bucket starts covering [fromAt, toAt). */
function seriesCte(q: ResolvedAnalyticsQuery, unit: ReportGranularity): Prisma.Sql {
  const u = unitLiteral(unit);
  return Prisma.sql`
    series AS (
      SELECT gs AS bucket FROM generate_series(
        date_trunc(${u}, ${q.fromAt}::timestamptz AT TIME ZONE ${IST}),
        date_trunc(${u}, (${q.toAt}::timestamptz - interval '1 millisecond') AT TIME ZONE ${IST}),
        ('1 ' || ${unit})::interval
      ) gs
    )
  `;
}

function bucketOf(unit: ReportGranularity, column: string): Prisma.Sql {
  return Prisma.sql`date_trunc(${unitLiteral(unit)}, ${Prisma.raw(column)} AT TIME ZONE ${IST})`;
}

export interface AnalyticsQuerySet {
  staffOptions: Prisma.Sql;
  bookingsByStatus: Prisma.Sql;
  bookingTrend: Prisma.Sql;
  enquiryStatus: Prisma.Sql;
  enquiryTrend: Prisma.Sql;
  staffSummary: Prisma.Sql;
  staffRows: Prisma.Sql;
  revenueSummary: Prisma.Sql;
  bookingValue: Prisma.Sql;
  paymentStatusBreakdown: Prisma.Sql;
  methodBreakdown: Prisma.Sql;
  financeTrend: Prisma.Sql;
  comparison: Prisma.Sql;
  services: Prisma.Sql;
  packages: Prisma.Sql;
  commissionSummary: Prisma.Sql;
  staffPaymentSummary: Prisma.Sql;
  monthly: Prisma.Sql;
}

export const STAFF_ROW_LIMIT = 200;
export const MONTHLY_ROW_LIMIT = 36;

export function buildAnalyticsQueries(q: ResolvedAnalyticsQuery): AnalyticsQuerySet {
  const f = q.filters;
  const ctes = sharedCtes(q);
  const unit = f.granularity;
  const bts = bookingTsColumn(q);
  const bookingWin = winOn(bts, q.fromAt, q.toAt);
  const atWin = winOn("at", q.fromAt, q.toAt);
  const enquiryWin = winOn(`e."submittedAt"`, q.fromAt, q.toAt);

  const staffOnly = f.staffId ? Prisma.sql`AND sp."id" = ${f.staffId}::uuid` : Prisma.empty;

  // ---- filter option list (always every staff member so the dropdown never shrinks) ----
  const staffOptions = Prisma.sql`
    SELECT sp."id"::text AS id, sp."code" AS code, sp."displayName" AS name, sp."isActive" AS is_active
    FROM "StaffProfile" sp
    ORDER BY sp."isActive" DESC, sp."displayName" ASC, sp."code" ASC
  `;

  // ---- bookings ----
  const bookingsByStatus = Prisma.sql`
    WITH ${ctes}
    SELECT status, model, COUNT(*)::bigint AS n
    FROM bkf
    WHERE ${bookingWin}
    GROUP BY status, model
  `;

  const bookingTrend = Prisma.sql`
    WITH ${ctes}, ${seriesCte(q, unit)},
    agg AS (
      SELECT ${bucketOf(unit, bts)} AS bucket,
             COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status IN ('PENDING','UNDER_REVIEW','QUOTATION_SHARED')) AS pending,
             COUNT(*) FILTER (WHERE status IN ('CONFIRMED','STAFF_ASSIGNED')) AS confirmed,
             COUNT(*) FILTER (WHERE status = 'COMPLETED') AS completed,
             COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
      FROM bkf
      WHERE ${bookingWin}
      GROUP BY 1
    )
    SELECT to_char(series.bucket, 'YYYY-MM-DD') AS bucket,
           COALESCE(agg.total, 0)::bigint AS total,
           COALESCE(agg.pending, 0)::bigint AS pending,
           COALESCE(agg.confirmed, 0)::bigint AS confirmed,
           COALESCE(agg.completed, 0)::bigint AS completed,
           COALESCE(agg.cancelled, 0)::bigint AS cancelled
    FROM series LEFT JOIN agg USING (bucket)
    ORDER BY series.bucket
  `;

  // ---- enquiries ----
  const enqCte = Prisma.sql`
    enq AS (
      SELECT e."id", e."status"::text AS status, e."submittedAt" AS at
      FROM "Enquiry" e
      WHERE ${enquiryWin}
    )
  `;

  const enquiryStatus = Prisma.sql`
    WITH ${enqCte}
    SELECT status,
           COUNT(*)::bigint AS n
    FROM enq
    GROUP BY status
  `;

  const enquiryTrend = Prisma.sql`
    WITH ${enqCte}, ${seriesCte(q, unit)},
    agg AS (
      SELECT ${bucketOf(unit, "at")} AS bucket,
             COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status = 'RESOLVED') AS resolved
      FROM enq
      GROUP BY 1
    )
    SELECT to_char(series.bucket, 'YYYY-MM-DD') AS bucket,
           COALESCE(agg.total, 0)::bigint AS total,
           COALESCE(agg.resolved, 0)::bigint AS resolved
    FROM series LEFT JOIN agg USING (bucket)
    ORDER BY series.bucket
  `;

  // ---- staff ----
  const staffSummary = Prisma.sql`
    SELECT COUNT(*)::bigint AS total,
           COUNT(*) FILTER (WHERE sp."isActive")::bigint AS active,
           COUNT(*) FILTER (WHERE NOT sp."isActive")::bigint AS inactive,
           COUNT(*) FILTER (WHERE ${winOn(`sp."createdAt"`, q.fromAt, q.toAt)})::bigint AS newly_joined
    FROM "StaffProfile" sp
    WHERE TRUE ${staffOnly}
  `;

  const oblStaff = f.staffId ? Prisma.sql`AND o."staffProfileId" = ${f.staffId}::uuid` : Prisma.empty;
  const crStaff = f.staffId ? Prisma.sql`AND cr."staffProfileId" = ${f.staffId}::uuid` : Prisma.empty;

  const staffRows = Prisma.sql`
    WITH ${ctes},
    bkw AS (SELECT id, status FROM bkf WHERE ${bookingWin}),
    asg AS (
      SELECT ba."staffProfileId" AS sid,
             COUNT(DISTINCT ba."bookingId") FILTER (WHERE ba."status" = 'ACTIVE' AND w.status <> 'CANCELLED') AS assigned,
             COUNT(DISTINCT ba."bookingId") FILTER (WHERE ba."status" = 'ACTIVE' AND w.status = 'COMPLETED') AS completed,
             COUNT(*) FILTER (WHERE ba."status" = 'REPLACED') AS replaced
      FROM "BookingAssignment" ba
      JOIN bkw w ON w.id = ba."bookingId"
      GROUP BY ba."staffProfileId"
    ),
    obl AS (
      SELECT o."staffProfileId" AS sid, SUM(o."amountInr") AS obligations,
             SUM(GREATEST(o."amountInr" - COALESCE(pp.paid, 0), 0)) AS pending
      FROM "StaffPaymentObligation" o
      LEFT JOIN LATERAL (
        SELECT SUM(p."amountInr") AS paid FROM "StaffPayment" p
        WHERE p."obligationId" = o."id" AND p."reversedAt" IS NULL
      ) pp ON TRUE
      WHERE ${winOn(`o."createdAt"`, q.fromAt, q.toAt)} ${oblStaff}
      GROUP BY o."staffProfileId"
    ),
    pay AS (
      SELECT sid, SUM(amt) AS paid FROM spay WHERE active AND ${atWin} GROUP BY sid
    ),
    com AS (
      SELECT cr."staffProfileId" AS sid, SUM(cr."commissionAmountInr") AS generated,
             SUM(COALESCE(cpp.paid, 0)) AS paid_to_date,
             SUM(GREATEST(cr."commissionAmountInr" - COALESCE(cpp.paid, 0), 0)) AS pending
      FROM "CommissionRecord" cr
      LEFT JOIN LATERAL (
        SELECT SUM(cp."amountInr") AS paid FROM "CommissionPayment" cp
        WHERE cp."commissionRecordId" = cr."id" AND cp."reversedAt" IS NULL
      ) cpp ON TRUE
      WHERE cr."reversedAt" IS NULL AND ${winOn(`cr."createdAt"`, q.fromAt, q.toAt)} ${crStaff}
      GROUP BY cr."staffProfileId"
    ),
    cpd AS (
      SELECT sid, SUM(amt) AS paid FROM cpay WHERE active AND ${atWin} GROUP BY sid
    )
    SELECT sp."id"::text AS id, sp."code" AS code, sp."displayName" AS name,
           sp."serviceCategory" AS category, sp."isActive" AS is_active,
           to_char(sp."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS joined_at,
           COALESCE(asg.assigned, 0)::bigint AS assigned,
           COALESCE(asg.completed, 0)::bigint AS completed,
           COALESCE(asg.replaced, 0)::bigint AS replaced,
           COALESCE(obl.obligations, 0)::bigint AS obligations,
           COALESCE(pay.paid, 0)::bigint AS paid_in_period,
           COALESCE(obl.pending, 0)::bigint AS payments_pending,
           COALESCE(com.generated, 0)::bigint AS commission_generated,
           COALESCE(com.paid_to_date, 0)::bigint AS commission_paid_to_date,
           COALESCE(com.pending, 0)::bigint AS commission_pending,
           COALESCE(cpd.paid, 0)::bigint AS commission_paid_in_period
    FROM "StaffProfile" sp
    LEFT JOIN asg ON asg.sid = sp."id"
    LEFT JOIN obl ON obl.sid = sp."id"
    LEFT JOIN pay ON pay.sid = sp."id"
    LEFT JOIN com ON com.sid = sp."id"
    LEFT JOIN cpd ON cpd.sid = sp."id"
    WHERE TRUE ${staffOnly}
    ORDER BY COALESCE(asg.completed, 0) DESC, COALESCE(asg.assigned, 0) DESC,
             sp."isActive" DESC, sp."displayName" ASC
    LIMIT ${STAFF_ROW_LIMIT + 1}
  `;

  // ---- revenue ----
  const revenueSummary = Prisma.sql`
    WITH ${ctes}
    SELECT
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND ${atWin}), 0)::bigint AS collected,
      COUNT(*) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND ${atWin})::bigint AS collected_count,
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus = 'CANCELLED' AND ${atWin}), 0)::bigint AS held_on_cancelled,
      COALESCE(SUM(amt) FILTER (WHERE reversed AND ${atWin}), 0)::bigint AS reversed,
      COUNT(*) FILTER (WHERE reversed AND ${atWin})::bigint AS reversed_count,
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND at >= ${q.toDate.dayStart}::timestamptz AND at < ${q.toDate.end}::timestamptz), 0)::bigint AS today,
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND at >= ${q.toDate.weekStart}::timestamptz AND at < ${q.toDate.end}::timestamptz), 0)::bigint AS week,
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND at >= ${q.toDate.monthStart}::timestamptz AND at < ${q.toDate.end}::timestamptz), 0)::bigint AS month,
      COALESCE(SUM(amt) FILTER (WHERE active AND bstatus <> 'CANCELLED' AND at >= ${q.toDate.yearStart}::timestamptz AND at < ${q.toDate.end}::timestamptz), 0)::bigint AS year
    FROM cash
  `;

  const bookingValue = Prisma.sql`
    WITH ${ctes}
    SELECT
      COALESCE(SUM(billed) FILTER (WHERE status <> 'CANCELLED'), 0)::bigint AS billed,
      COALESCE(SUM(quoted) FILTER (WHERE status <> 'CANCELLED'), 0)::bigint AS quoted,
      COALESCE(SUM(received) FILTER (WHERE status <> 'CANCELLED' AND billed IS NOT NULL), 0)::bigint AS received,
      COALESCE(SUM(GREATEST(billed - received, 0)) FILTER (WHERE status <> 'CANCELLED' AND billed IS NOT NULL), 0)::bigint AS outstanding
    FROM bkf
    WHERE ${bookingWin}
  `;

  const paymentStatusBreakdown = Prisma.sql`
    WITH ${ctes}
    SELECT pay_status AS status,
           COUNT(*)::bigint AS bookings,
           COALESCE(SUM(billed), 0)::bigint AS billed,
           COALESCE(SUM(received) FILTER (WHERE billed IS NOT NULL), 0)::bigint AS received,
           COALESCE(SUM(GREATEST(billed - received, 0)) FILTER (WHERE billed IS NOT NULL), 0)::bigint AS outstanding
    FROM bkf
    WHERE status <> 'CANCELLED' AND ${bookingWin}
    GROUP BY pay_status
  `;

  const methodBreakdown = Prisma.sql`
    WITH ${ctes}
    SELECT method, COALESCE(SUM(amt), 0)::bigint AS amount, COUNT(*)::bigint AS n
    FROM cash
    WHERE active AND bstatus <> 'CANCELLED' AND ${atWin}
    GROUP BY method
    ORDER BY SUM(amt) DESC, method ASC
  `;

  const financeTrend = Prisma.sql`
    WITH ${ctes}, ${seriesCte(q, unit)},
    r AS (SELECT ${bucketOf(unit, "at")} AS bucket, SUM(amt) AS v FROM cash
          WHERE active AND bstatus <> 'CANCELLED' AND ${atWin} GROUP BY 1),
    s AS (SELECT ${bucketOf(unit, "at")} AS bucket, SUM(amt) AS v FROM spay
          WHERE active AND ${atWin} GROUP BY 1),
    c AS (SELECT ${bucketOf(unit, "at")} AS bucket, SUM(amt) AS v FROM cpay
          WHERE active AND ${atWin} GROUP BY 1)
    SELECT to_char(series.bucket, 'YYYY-MM-DD') AS bucket,
           COALESCE(r.v, 0)::bigint AS revenue,
           COALESCE(s.v, 0)::bigint AS staff_paid,
           COALESCE(c.v, 0)::bigint AS commission_paid
    FROM series
    LEFT JOIN r USING (bucket)
    LEFT JOIN s USING (bucket)
    LEFT JOIN c USING (bucket)
    ORDER BY series.bucket
  `;

  // ---- growth comparison (selected period vs the equal-length period before it) ----
  const curWin = (col: string) => winOn(col, q.fromAt, q.toAt);
  const prevWin = (col: string) => winOn(col, q.prevFromAt, q.prevToAt);
  const comparison = Prisma.sql`
    WITH ${ctes}
    SELECT
      (SELECT COUNT(*) FROM bkf WHERE ${curWin(bts)})::bigint AS bookings_cur,
      (SELECT COUNT(*) FROM bkf WHERE ${prevWin(bts)})::bigint AS bookings_prev,
      (SELECT COALESCE(SUM(billed), 0) FROM bkf WHERE status <> 'CANCELLED' AND ${curWin(bts)})::bigint AS value_cur,
      (SELECT COALESCE(SUM(billed), 0) FROM bkf WHERE status <> 'CANCELLED' AND ${prevWin(bts)})::bigint AS value_prev,
      (SELECT COUNT(*) FROM "Enquiry" e WHERE ${curWin(`e."submittedAt"`)})::bigint AS enquiries_cur,
      (SELECT COUNT(*) FROM "Enquiry" e WHERE ${prevWin(`e."submittedAt"`)})::bigint AS enquiries_prev,
      (SELECT COALESCE(SUM(amt), 0) FROM cash WHERE active AND bstatus <> 'CANCELLED' AND ${curWin("at")})::bigint AS revenue_cur,
      (SELECT COALESCE(SUM(amt), 0) FROM cash WHERE active AND bstatus <> 'CANCELLED' AND ${prevWin("at")})::bigint AS revenue_prev,
      (SELECT COALESCE(SUM(amt), 0) FROM spay WHERE active AND ${curWin("at")})::bigint AS staff_cur,
      (SELECT COALESCE(SUM(amt), 0) FROM spay WHERE active AND ${prevWin("at")})::bigint AS staff_prev,
      (SELECT COALESCE(SUM(amt), 0) FROM cpay WHERE active AND ${curWin("at")})::bigint AS commission_cur,
      (SELECT COALESCE(SUM(amt), 0) FROM cpay WHERE active AND ${prevWin("at")})::bigint AS commission_prev
  `;

  // ---- services & packages (non-cancelled bookings in the window) ----
  const services = Prisma.sql`
    WITH ${ctes}
    SELECT bs."serviceId"::text AS id,
           COALESCE(s."name", MAX(bs."serviceNameSnapshot")) AS name,
           COUNT(DISTINCT bs."bookingId")::bigint AS bookings
    FROM "BookingService" bs
    JOIN bkf ON bkf.id = bs."bookingId"
    LEFT JOIN "Service" s ON s."id" = bs."serviceId"
    WHERE bkf.status <> 'CANCELLED' AND ${bookingWin}
    GROUP BY bs."serviceId", s."name"
    ORDER BY COUNT(DISTINCT bs."bookingId") DESC, COALESCE(s."name", MAX(bs."serviceNameSnapshot")) ASC
    LIMIT 10
  `;

  const packages = Prisma.sql`
    WITH ${ctes}
    SELECT bps."packageId"::text AS id,
           COALESCE(sp."name", MAX(bps."packageNameSnapshot")) AS name,
           COUNT(DISTINCT bps."bookingId")::bigint AS bookings,
           COALESCE(SUM(bps."quantity"), 0)::bigint AS units
    FROM "BookingPackageSelection" bps
    JOIN bkf ON bkf.id = bps."bookingId"
    LEFT JOIN "ServicePackage" sp ON sp."id" = bps."packageId"
    WHERE bkf.status <> 'CANCELLED' AND ${bookingWin}
    GROUP BY bps."packageId", sp."name"
    ORDER BY COUNT(DISTINCT bps."bookingId") DESC, COALESCE(sp."name", MAX(bps."packageNameSnapshot")) ASC
    LIMIT 10
  `;

  // ---- commission summary (records created in the window) ----
  const commissionSummary = Prisma.sql`
    WITH ${ctes},
    rec AS (
      SELECT cr."commissionAmountInr" AS amt, (cr."reversedAt" IS NOT NULL) AS reversed,
             COALESCE(pp.paid, 0) AS paid
      FROM "CommissionRecord" cr
      LEFT JOIN LATERAL (
        SELECT SUM(cp."amountInr") AS paid FROM "CommissionPayment" cp
        WHERE cp."commissionRecordId" = cr."id" AND cp."reversedAt" IS NULL
      ) pp ON TRUE
      WHERE ${winOn(`cr."createdAt"`, q.fromAt, q.toAt)} ${crStaff}
    )
    SELECT
      COALESCE(SUM(amt) FILTER (WHERE NOT reversed), 0)::bigint AS generated,
      COUNT(*) FILTER (WHERE NOT reversed)::bigint AS generated_count,
      COALESCE(SUM(paid) FILTER (WHERE NOT reversed), 0)::bigint AS paid_to_date,
      COALESCE(SUM(GREATEST(amt - paid, 0)) FILTER (WHERE NOT reversed), 0)::bigint AS pending,
      COALESCE(SUM(amt) FILTER (WHERE reversed), 0)::bigint AS reversed_records,
      (SELECT COALESCE(SUM(amt), 0) FROM cpay WHERE active AND ${atWin})::bigint AS paid_in_period
    FROM rec
  `;

  // ---- staff payment summary (obligations created in the window) ----
  const staffPaymentSummary = Prisma.sql`
    WITH ${ctes},
    obl AS (
      SELECT o."amountInr" AS amt, o."dueDate" AS due, COALESCE(pp.paid, 0) AS paid
      FROM "StaffPaymentObligation" o
      LEFT JOIN LATERAL (
        SELECT SUM(p."amountInr") AS paid FROM "StaffPayment" p
        WHERE p."obligationId" = o."id" AND p."reversedAt" IS NULL
      ) pp ON TRUE
      WHERE ${winOn(`o."createdAt"`, q.fromAt, q.toAt)} ${oblStaff}
    )
    SELECT
      COALESCE((SELECT SUM(amt) FROM obl), 0)::bigint AS obligations,
      (SELECT COUNT(*) FROM obl)::bigint AS obligations_count,
      COALESCE((SELECT SUM(paid) FROM obl), 0)::bigint AS paid_to_date,
      COALESCE((SELECT SUM(GREATEST(amt - paid, 0)) FROM obl), 0)::bigint AS pending,
      COALESCE((SELECT SUM(amt - paid) FROM obl WHERE due IS NOT NULL AND due < ${q.todayDate} AND amt > paid), 0)::bigint AS overdue,
      (SELECT COUNT(*) FROM obl WHERE due IS NOT NULL AND due < ${q.todayDate} AND amt > paid)::bigint AS overdue_count,
      COALESCE((SELECT SUM(amt) FROM spay WHERE active AND ${atWin}), 0)::bigint AS paid_in_period,
      (SELECT COUNT(*) FROM spay WHERE active AND ${atWin})::bigint AS paid_in_period_count,
      COALESCE((SELECT SUM(amt) FROM spay WHERE NOT active AND ${atWin}), 0)::bigint AS reversed_in_period
  `;

  // ---- month-by-month business performance (capped at the most recent MONTHLY_ROW_LIMIT months) ----
  const lastInstant = Prisma.sql`(${q.toAt}::timestamptz - interval '1 millisecond') AT TIME ZONE ${IST}`;
  const mb = (col: string) => bucketOf("month", col);
  const monthly = Prisma.sql`
    WITH ${ctes},
    months AS (
      SELECT gs AS bucket FROM generate_series(
        GREATEST(
          date_trunc('month', ${q.fromAt}::timestamptz AT TIME ZONE ${IST}),
          date_trunc('month', ${lastInstant}) - ${`${MONTHLY_ROW_LIMIT - 1} months`}::interval
        ),
        date_trunc('month', ${lastInstant}),
        interval '1 month'
      ) gs
    ),
    bk_m AS (
      SELECT ${mb(bts)} AS bucket, COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status = 'COMPLETED') AS completed,
             COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
      FROM bkf WHERE ${bookingWin} GROUP BY 1
    ),
    enq_m AS (
      SELECT ${mb(`e."submittedAt"`)} AS bucket, COUNT(*) AS total
      FROM "Enquiry" e WHERE ${enquiryWin} GROUP BY 1
    ),
    rev_m AS (
      SELECT ${mb("at")} AS bucket, SUM(amt) AS v FROM cash
      WHERE active AND bstatus <> 'CANCELLED' AND ${atWin} GROUP BY 1
    ),
    sp_m AS (SELECT ${mb("at")} AS bucket, SUM(amt) AS v FROM spay WHERE active AND ${atWin} GROUP BY 1),
    cp_m AS (SELECT ${mb("at")} AS bucket, SUM(amt) AS v FROM cpay WHERE active AND ${atWin} GROUP BY 1),
    cr_m AS (
      SELECT ${mb(`cr."createdAt"`)} AS bucket, SUM(cr."commissionAmountInr") AS v
      FROM "CommissionRecord" cr
      WHERE cr."reversedAt" IS NULL AND ${winOn(`cr."createdAt"`, q.fromAt, q.toAt)} ${crStaff}
      GROUP BY 1
    ),
    ob_m AS (
      SELECT ${mb(`o."createdAt"`)} AS bucket, SUM(o."amountInr") AS v
      FROM "StaffPaymentObligation" o
      WHERE ${winOn(`o."createdAt"`, q.fromAt, q.toAt)} ${oblStaff}
      GROUP BY 1
    )
    SELECT to_char(months.bucket, 'YYYY-MM') AS bucket,
           COALESCE(bk_m.total, 0)::bigint AS bookings,
           COALESCE(bk_m.completed, 0)::bigint AS completed,
           COALESCE(bk_m.cancelled, 0)::bigint AS cancelled,
           COALESCE(enq_m.total, 0)::bigint AS enquiries,
           COALESCE(rev_m.v, 0)::bigint AS revenue,
           COALESCE(sp_m.v, 0)::bigint AS staff_paid,
           COALESCE(cp_m.v, 0)::bigint AS commission_paid,
           COALESCE(cr_m.v, 0)::bigint AS commission_generated,
           COALESCE(ob_m.v, 0)::bigint AS obligations
    FROM months
    LEFT JOIN bk_m USING (bucket)
    LEFT JOIN enq_m USING (bucket)
    LEFT JOIN rev_m USING (bucket)
    LEFT JOIN sp_m USING (bucket)
    LEFT JOIN cp_m USING (bucket)
    LEFT JOIN cr_m USING (bucket)
    LEFT JOIN ob_m USING (bucket)
    ORDER BY months.bucket
  `;

  return {
    staffOptions,
    bookingsByStatus,
    bookingTrend,
    enquiryStatus,
    enquiryTrend,
    staffSummary,
    staffRows,
    revenueSummary,
    bookingValue,
    paymentStatusBreakdown,
    methodBreakdown,
    financeTrend,
    comparison,
    services,
    packages,
    commissionSummary,
    staffPaymentSummary,
    monthly,
  };
}