
import type { Prisma } from "@prisma/client";
import type { BookingStatusValue } from "@/lib/booking-constants";
import { addCalendarDays, buildIstDate } from "@/lib/booking-interval";
import type { EnquiryStatusValue } from "@/lib/enquiry-constants";
import { prisma } from "@/server/db/prisma";
import type {
  DashboardBookingStatusCounts,
  DashboardEnquiryStatusCounts,
  DashboardTrendPoint,
} from "@/types/booking-api";
import type { ResolvedDashboardPeriod } from "./dashboard.admin.schema";

function emptyBookingCounts(): DashboardBookingStatusCounts {
  return {
    total: 0,
    PENDING: 0,
    UNDER_REVIEW: 0,
    QUOTATION_SHARED: 0,
    CONFIRMED: 0,
    STAFF_ASSIGNED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
}

function extractCount(count: unknown): number {
  if (typeof count === "object" && count !== null && "_all" in count) {
    const val = (count as { _all?: number })._all;
    return typeof val === "number" ? val : 0;
  }
  return 0;
}

function mapGroupedBookings(
  rows: { status: BookingStatusValue; _count?: unknown }[],
): DashboardBookingStatusCounts {
  const counts = emptyBookingCounts();
  for (const row of rows) {
    const n = extractCount(row._count);
    counts[row.status] = n;
    counts.total += n;
  }
  return counts;
}

function emptyEnquiryCounts(): DashboardEnquiryStatusCounts {
  return { total: 0, NEW: 0, IN_PROGRESS: 0, CONTACTED: 0, RESOLVED: 0, CLOSED: 0, SPAM: 0 };
}

function mapGroupedEnquiries(
  rows: { status: EnquiryStatusValue; _count?: unknown }[],
): DashboardEnquiryStatusCounts {
  const counts = emptyEnquiryCounts();
  for (const row of rows) {
    const n = extractCount(row._count);
    counts[row.status] = n;
    counts.total += n;
  }
  return counts;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The last `count` IST calendar months ("YYYY-MM"), oldest first, ending with the current month. */
function lastMonthKeys(todayIstStr: string, count: number): string[] {
  const year = Number(todayIstStr.slice(0, 4));
  const month = Number(todayIstStr.slice(5, 7)); // 1-12
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const index = month - 1 - i; // may be negative -> previous year
    const y = year + Math.floor(index / 12);
    const m = ((index % 12) + 12) % 12;
    keys.push(`${y}-${String(m + 1).padStart(2, "0")}`);
  }
  return keys;
}

/** The last `count` IST days ("YYYY-MM-DD"), oldest first, ending today. */
function lastDayKeys(todayIstStr: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addCalendarDays(todayIstStr, i - (count - 1)));
}

function buildTrend(
  keys: string[],
  labelFor: (key: string) => string,
  bookingRows: { bucket: string; count: bigint }[],
  enquiryRows: { bucket: string; count: bigint }[],
): DashboardTrendPoint[] {
  const bookings = new Map(bookingRows.map((r) => [r.bucket, Number(r.count)]));
  const enquiries = new Map(enquiryRows.map((r) => [r.bucket, Number(r.count)]));
  return keys.map((key) => ({
    key,
    label: labelFor(key),
    bookings: bookings.get(key) ?? 0,
    enquiries: enquiries.get(key) ?? 0,
  }));
}

export const dashboardRepository = {
  async getDashboardMetrics(period: ResolvedDashboardPeriod) {
    const createdWhere: Prisma.BookingWhereInput =
      period.createdStartAt && period.createdEndAt
        ? { submittedAt: { gte: period.createdStartAt, lt: period.createdEndAt } }
        : {};

    const eventWhere: Prisma.BookingWhereInput =
      period.eventStartDate && period.eventEndDate
        ? { eventDate: { gte: period.eventStartDate, lte: period.eventEndDate } }
        : {};

    const enquiryWhere: Prisma.EnquiryWhereInput =
      period.createdStartAt && period.createdEndAt
        ? { submittedAt: { gte: period.createdStartAt, lt: period.createdEndAt } }
        : {};

    const now = new Date();

    /* Trend windows (always IST, independent of the period filter). */
    const monthKeys = lastMonthKeys(period.todayIstStr, 6);
    const dayKeys = lastDayKeys(period.todayIstStr, 7);
    const monthWindowStart = buildIstDate(`${monthKeys[0]}-01`, 0, 0, 0);
    const dayWindowStart = buildIstDate(dayKeys[0], 0, 0, 0);

    const [
      bookingsCreatedGroups,
      eventsScheduledGroups,
      enquiryGroups,
      activeStaffCount,
      activePackagesCount,
      upcomingConfirmedEvents,
      upcomingNeedingAssignmentRows,
      activeUnavailabilityCount,
      recentBookings,
      recentEnquiries,
      recentStatusChanges,
      recentAssignments,
      allBookingGroups,
      allEnquiryGroups,
      customerCountRows,
      monthlyBookingRows,
      monthlyEnquiryRows,
      dailyBookingRows,
      dailyEnquiryRows,
    ] = await prisma.$transaction([
      prisma.booking.groupBy({
        by: ["status"],
        where: createdWhere,
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      prisma.booking.groupBy({
        by: ["status"],
        where: eventWhere,
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["status"],
        where: enquiryWhere,
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      prisma.staffProfile.count({ where: { isActive: true } }),
      prisma.servicePackage.count({ where: { isActive: true } }),
      prisma.booking.count({
        where: {
          status: { in: ["CONFIRMED", "STAFF_ASSIGNED"] },
          eventDate: { gte: period.todayIstDate },
        },
      }),
      prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*)::bigint AS count
        FROM "Booking" b
        WHERE b."status" IN ('CONFIRMED'::"BookingStatus", 'STAFF_ASSIGNED'::"BookingStatus")
          AND b."eventDate" >= ${period.todayIstDate}
          AND (
            SELECT COUNT(*)
            FROM "BookingAssignment" ba
            WHERE ba."bookingId" = b."id" AND ba."status" = 'ACTIVE'::"AssignmentStatus"
          ) < b."staffCount"
      `,
      prisma.staffUnavailability.count({
        where: { isActive: true, endAt: { gte: now } },
      }),
      prisma.booking.findMany({
        take: 5,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          referenceNumber: true,
          fullName: true,
          eventType: true,
          eventDate: true,
          status: true,
          submittedAt: true,
        },
      }),
      prisma.enquiry.findMany({
        take: 5,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          referenceNumber: true,
          fullName: true,
          status: true,
          submittedAt: true,
        },
      }),
      prisma.bookingStatusHistory.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          bookingId: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          changedBy: true,
          createdAt: true,
          booking: { select: { referenceNumber: true } },
        },
      }),
      prisma.bookingAssignment.findMany({
        take: 8,
        orderBy: { assignedAt: "desc" },
        select: {
          id: true,
          bookingId: true,
          status: true,
          assignedAt: true,
          replacedAt: true,
          replacementReason: true,
          booking: { select: { referenceNumber: true } },
          staffProfile: { select: { displayName: true, code: true } },
        },
      }),
      prisma.booking.groupBy({
        by: ["status"],
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["status"],
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
      /* Customers are not a table: same rule as the Customers screen (distinct normalized phone). */
      prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*)::bigint AS count
        FROM (
          SELECT TRIM("normalizedPhone") AS phone FROM "Booking" WHERE TRIM("normalizedPhone") <> ''
          UNION
          SELECT TRIM("normalizedPhone") AS phone FROM "Enquiry" WHERE TRIM("normalizedPhone") <> ''
        ) AS customers
      `,
      prisma.$queryRaw<{ bucket: string; count: bigint }[]>`
        SELECT to_char("submittedAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS bucket, COUNT(*)::bigint AS count
        FROM "Booking"
        WHERE "submittedAt" >= ${monthWindowStart}
        GROUP BY 1
      `,
      prisma.$queryRaw<{ bucket: string; count: bigint }[]>`
        SELECT to_char("submittedAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS bucket, COUNT(*)::bigint AS count
        FROM "Enquiry"
        WHERE "submittedAt" >= ${monthWindowStart}
        GROUP BY 1
      `,
      prisma.$queryRaw<{ bucket: string; count: bigint }[]>`
        SELECT to_char("submittedAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS bucket, COUNT(*)::bigint AS count
        FROM "Booking"
        WHERE "submittedAt" >= ${dayWindowStart}
        GROUP BY 1
      `,
      prisma.$queryRaw<{ bucket: string; count: bigint }[]>`
        SELECT to_char("submittedAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS bucket, COUNT(*)::bigint AS count
        FROM "Enquiry"
        WHERE "submittedAt" >= ${dayWindowStart}
        GROUP BY 1
      `,
    ]);

    const enquiryStats = { total: 0, newCount: 0, inProgressCount: 0, contactedCount: 0 };
    for (const row of enquiryGroups) {
      const n = extractCount(row._count);
      enquiryStats.total += n;
      if (row.status === "NEW") enquiryStats.newCount = n;
      if (row.status === "IN_PROGRESS") enquiryStats.inProgressCount = n;
      if (row.status === "CONTACTED") enquiryStats.contactedCount = n;
    }

    return {
      generatedAt: now.toISOString(),
      totals: {
        customers: Number(customerCountRows[0]?.count ?? 0),
        bookings: mapGroupedBookings(allBookingGroups),
        enquiries: mapGroupedEnquiries(allEnquiryGroups),
      },
      monthlyTrend: buildTrend(
        monthKeys,
        (key) => MONTH_LABELS[Number(key.slice(5, 7)) - 1] ?? key,
        monthlyBookingRows,
        monthlyEnquiryRows,
      ),
      dailyTrend: buildTrend(
        dayKeys,
        (key) => WEEKDAY_LABELS[new Date(`${key}T00:00:00.000Z`).getUTCDay()] ?? key,
        dailyBookingRows,
        dailyEnquiryRows,
      ),
      filter: {
        preset: period.preset,
        from: period.from,
        to: period.to,
      },
      bookingsCreatedInPeriod: mapGroupedBookings(bookingsCreatedGroups),
      eventsScheduledInPeriod: mapGroupedBookings(eventsScheduledGroups),
      enquiriesInPeriod: enquiryStats,
      operations: {
        activeStaffCount,
        activePackagesCount,
        upcomingConfirmedEvents,
        upcomingEventsNeedingAssignment: Number(upcomingNeedingAssignmentRows[0]?.count ?? 0),
        activeUnavailabilityCount,
      },
      recentActivity: {
        bookings: recentBookings.map((b) => ({
          id: b.id,
          referenceNumber: b.referenceNumber,
          fullName: b.fullName,
          eventType: b.eventType,
          eventDate: b.eventDate.toISOString().slice(0, 10),
          status: b.status,
          submittedAt: b.submittedAt.toISOString(),
        })),
        enquiries: recentEnquiries.map((e) => ({
          id: e.id,
          referenceNumber: e.referenceNumber,
          fullName: e.fullName,
          status: e.status,
          submittedAt: e.submittedAt.toISOString(),
        })),
        statusChanges: recentStatusChanges.map((h) => ({
          id: h.id,
          bookingId: h.bookingId,
          referenceNumber: h.booking.referenceNumber,
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          changedBy: h.changedBy,
          createdAt: h.createdAt.toISOString(),
        })),
        assignments: recentAssignments.map((a) => ({
          id: a.id,
          bookingId: a.bookingId,
          referenceNumber: a.booking.referenceNumber,
          staffName: a.staffProfile.displayName,
          staffCode: a.staffProfile.code,
          status: a.status,
          assignedAt: a.assignedAt.toISOString(),
          replacedAt: a.replacedAt?.toISOString() ?? null,
          replacementReason: a.replacementReason,
        })),
      },
    };
  },
};