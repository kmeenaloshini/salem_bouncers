import { z } from "zod";
import { addCalendarDays, buildIstDate } from "@/lib/booking-interval";
import { isRealIsoDate } from "@/lib/iso-date";
import { validationError } from "@/server/lib/errors";
import { zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";
import { getIstTodayDateString } from "@/server/modules/dashboard/dashboard.admin.schema";
import {
  REPORT_BOOKING_STATUSES,
  REPORT_DATE_BASES,
  REPORT_GRANULARITIES,
  REPORT_PAYMENT_METHODS,
  REPORT_PAYMENT_STATUSES,
  type ReportGranularity,
  type ReportsAnalyticsFilters,
} from "@/types/reports-api";

export const MAX_REPORT_RANGE_DAYS = 3660; // ~10 years
export const MAX_TREND_BUCKETS = 400;

/** Fully resolved, validated analytics request (all IST boundaries pre-computed). */
export interface ResolvedAnalyticsQuery {
  filters: ReportsAnalyticsFilters;
  /** [fromAt, toAt) in absolute time; toAt is the IST midnight after the last selected day. */
  fromAt: Date;
  toAt: Date;
  /** Equal-length period immediately before the selected one, used for growth comparison. */
  prevFrom: string;
  prevTo: string;
  prevFromAt: Date;
  prevToAt: Date;
  todayIst: string;
  /** Today (IST) as a UTC-midnight Date for comparison with @db.Date columns. */
  todayDate: Date;
  /** Fixed "so far" windows (today / week / month / year) ending at the end of today IST. */
  toDate: {
    dayStart: Date;
    weekStart: Date;
    monthStart: Date;
    yearStart: Date;
    end: Date;
  };
}

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

function dateField(label: string) {
  return optionalText.refine((v) => v === undefined || isRealIsoDate(v), {
    message: `${label} must be a valid date in YYYY-MM-DD format.`,
  });
}

const querySchema = z.object({
  from: dateField("From date"),
  to: dateField("To date"),
  granularity: optionalText.refine(
    (v) => v === undefined || (REPORT_GRANULARITIES as readonly string[]).includes(v),
    { message: "Grouping must be day, week, month or year." },
  ),
  dateBasis: optionalText.refine(
    (v) => v === undefined || (REPORT_DATE_BASES as readonly string[]).includes(v),
    { message: "Date basis must be booked or event." },
  ),
  staffId: optionalText.refine((v) => v === undefined || z.string().uuid().safeParse(v).success, {
    message: "Select a valid staff member.",
  }),
  bookingStatus: optionalText.refine(
    (v) => v === undefined || (REPORT_BOOKING_STATUSES as readonly string[]).includes(v),
    { message: "Select a valid booking status." },
  ),
  paymentStatus: optionalText.refine(
    (v) => v === undefined || (REPORT_PAYMENT_STATUSES as readonly string[]).includes(v),
    { message: "Select a valid payment status." },
  ),
  paymentMethod: optionalText.refine(
    (v) => v === undefined || (REPORT_PAYMENT_METHODS as readonly string[]).includes(v),
    { message: "Select a valid payment method." },
  ),
});

function daysBetweenInclusive(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`);
  return Math.round(ms / 86_400_000) + 1;
}

export function autoGranularity(days: number): ReportGranularity {
  if (days <= 45) return "day";
  if (days <= 180) return "week";
  if (days <= 1100) return "month";
  return "year";
}

/** Number of chart buckets a range produces (always counts the partial first/last bucket). */
export function estimateBucketCount(from: string, to: string, unit: ReportGranularity): number {
  const days = daysBetweenInclusive(from, to);
  if (unit === "day") return days;
  if (unit === "week") return Math.ceil(days / 7) + 1;
  const fromY = Number(from.slice(0, 4));
  const toY = Number(to.slice(0, 4));
  if (unit === "year") return toY - fromY + 1;
  return (toY - fromY) * 12 + (Number(to.slice(5, 7)) - Number(from.slice(5, 7))) + 1;
}

function weekStartIst(dateStr: string): string {
  const dow = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay(); // 0 = Sunday
  return addCalendarDays(dateStr, -((dow + 6) % 7)); // Monday-based, matches PostgreSQL date_trunc('week')
}

/**
 * Parses and validates the analytics query string. Missing dates default to the last 30 days (IST).
 * Throws a 400 validation error for malformed or impossible filters.
 */
export function parseReportsAnalyticsQuery(
  searchParams: URLSearchParams,
  now: Date = new Date(),
): ResolvedAnalyticsQuery {
  const parsed = querySchema.safeParse({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    granularity: searchParams.get("granularity") ?? undefined,
    dateBasis: searchParams.get("dateBasis") ?? undefined,
    staffId: searchParams.get("staffId") ?? undefined,
    bookingStatus: searchParams.get("bookingStatus") ?? undefined,
    paymentStatus: searchParams.get("paymentStatus") ?? undefined,
    paymentMethod: searchParams.get("paymentMethod") ?? undefined,
  });
  if (!parsed.success) throw validationError(zodIssuesToFieldErrors(parsed.error));

  const todayIst = getIstTodayDateString(now);
  let from = parsed.data.from;
  let to = parsed.data.to;
  if (!from && !to) {
    to = todayIst;
    from = addCalendarDays(todayIst, -29);
  } else if (!to) {
    to = todayIst < from! ? from : todayIst;
  } else if (!from) {
    from = addCalendarDays(to, -29);
  }
  const fromDate = from!;
  const toDay = to!;

  if (toDay < fromDate) {
    throw validationError({ to: "End date cannot be earlier than start date." });
  }
  const days = daysBetweenInclusive(fromDate, toDay);
  if (days > MAX_REPORT_RANGE_DAYS) {
    throw validationError({ to: "Date range is too long. Choose a range of at most 10 years." });
  }

  const granularity = (parsed.data.granularity as ReportGranularity | undefined) ?? autoGranularity(days);
  const buckets = estimateBucketCount(fromDate, toDay, granularity);
  if (buckets > MAX_TREND_BUCKETS) {
    throw validationError({
      granularity: `This range would produce ${buckets} chart points. Choose a coarser grouping or a shorter range.`,
    });
  }

  const prevTo = addCalendarDays(fromDate, -1);
  const prevFrom = addCalendarDays(fromDate, -days);

  const tomorrowStart = buildIstDate(addCalendarDays(todayIst, 1), 0, 0, 0);

  return {
    filters: {
      from: fromDate,
      to: toDay,
      granularity,
      dateBasis: (parsed.data.dateBasis as ReportsAnalyticsFilters["dateBasis"] | undefined) ?? "booked",
      staffId: parsed.data.staffId ?? null,
      bookingStatus: (parsed.data.bookingStatus as ReportsAnalyticsFilters["bookingStatus"]) ?? null,
      paymentStatus: (parsed.data.paymentStatus as ReportsAnalyticsFilters["paymentStatus"]) ?? null,
      paymentMethod: parsed.data.paymentMethod ?? null,
    },
    fromAt: buildIstDate(fromDate, 0, 0, 0),
    toAt: buildIstDate(addCalendarDays(toDay, 1), 0, 0, 0),
    prevFrom,
    prevTo,
    prevFromAt: buildIstDate(prevFrom, 0, 0, 0),
    prevToAt: buildIstDate(addCalendarDays(prevTo, 1), 0, 0, 0),
    todayIst,
    todayDate: new Date(`${todayIst}T00:00:00.000Z`),
    toDate: {
      dayStart: buildIstDate(todayIst, 0, 0, 0),
      weekStart: buildIstDate(weekStartIst(todayIst), 0, 0, 0),
      monthStart: buildIstDate(`${todayIst.slice(0, 7)}-01`, 0, 0, 0),
      yearStart: buildIstDate(`${todayIst.slice(0, 4)}-01-01`, 0, 0, 0),
      end: tomorrowStart,
    },
  };
}
