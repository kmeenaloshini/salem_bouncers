import { Prisma } from "@prisma/client";
import type { BookingStatusValue } from "@/lib/booking-constants";
import { addCalendarDays, buildIstDate } from "@/lib/booking-interval";
import { prisma } from "@/server/db/prisma";
import type { AdminCustomerListQuery } from "./customer.admin.schema";

export interface RawCustomerSummaryRow {
  normalizedPhone: string;
  fullName: string;
  email: string | null;
  totalBookings: bigint;
  totalEnquiries: bigint;
  mostRecentBookingAt: Date | null;
  mostRecentEnquiryAt: Date | null;
  latestBookingStatus: BookingStatusValue | null;
  latestActivityAt: Date;
  hasSharedEmailConflict: boolean;
  totalCount: bigint;
}

export const customerRepository = {
  async listForAdmin(query: AdminCustomerListQuery) {
    const conditions: Prisma.Sql[] = [];

    if (query.q) {
      const pattern = `%${query.q}%`;
      conditions.push(
        Prisma.sql`(c."fullName" ILIKE ${pattern} OR c."normalizedPhone" ILIKE ${pattern} OR COALESCE(c."email", '') ILIKE ${pattern})`,
      );
    }
    if (query.status) {
      conditions.push(Prisma.sql`c."latestBookingStatus" = ${query.status}::"BookingStatus"`);
    }
    if (query.from) {
      const fromAt = buildIstDate(query.from, 0, 0, 0);
      conditions.push(Prisma.sql`c."latestActivityAt" >= ${fromAt}`);
    }
    if (query.to) {
      const toAt = buildIstDate(addCalendarDays(query.to, 1), 0, 0, 0);
      conditions.push(Prisma.sql`c."latestActivityAt" < ${toAt}`);
    }

    const whereClause =
      conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;

    const orderExpr =
      query.sortBy === "bookingCount"
        ? query.sortOrder === "asc"
          ? Prisma.sql`c."totalBookings" ASC, c."latestActivityAt" DESC`
          : Prisma.sql`c."totalBookings" DESC, c."latestActivityAt" DESC`
        : query.sortOrder === "asc"
          ? Prisma.sql`c."latestActivityAt" ASC`
          : Prisma.sql`c."latestActivityAt" DESC`;

    const offset = (query.page - 1) * query.pageSize;

    const rows = await prisma.$queryRaw<RawCustomerSummaryRow[]>(Prisma.sql`
      WITH booking_agg AS (
        SELECT
          TRIM("normalizedPhone") AS "normalizedPhone",
          COUNT(*)::bigint AS "totalBookings",
          MAX("submittedAt") AS "mostRecentBookingAt",
          (ARRAY_AGG("fullName" ORDER BY "submittedAt" DESC))[1] AS "latestBookingName",
          (ARRAY_AGG("email" ORDER BY "submittedAt" DESC))[1] AS "latestBookingEmail",
          (ARRAY_AGG("status" ORDER BY "submittedAt" DESC))[1] AS "latestBookingStatus"
        FROM "Booking"
        WHERE TRIM("normalizedPhone") <> ''
        GROUP BY TRIM("normalizedPhone")
      ),
      enquiry_agg AS (
        SELECT
          TRIM("normalizedPhone") AS "normalizedPhone",
          COUNT(*)::bigint AS "totalEnquiries",
          MAX("submittedAt") AS "mostRecentEnquiryAt",
          (ARRAY_AGG("fullName" ORDER BY "submittedAt" DESC))[1] AS "latestEnquiryName",
          (ARRAY_AGG("email" ORDER BY "submittedAt" DESC) FILTER (WHERE "email" IS NOT NULL AND TRIM("email") <> ''))[1] AS "latestEnquiryEmail"
        FROM "Enquiry"
        WHERE TRIM("normalizedPhone") <> ''
        GROUP BY TRIM("normalizedPhone")
      ),
      combined AS (
        SELECT
          COALESCE(b."normalizedPhone", e."normalizedPhone") AS "normalizedPhone",
          CASE
            WHEN b."mostRecentBookingAt" IS NOT NULL AND (e."mostRecentEnquiryAt" IS NULL OR b."mostRecentBookingAt" >= e."mostRecentEnquiryAt")
              THEN b."latestBookingName"
            ELSE e."latestEnquiryName"
          END AS "fullName",
          CASE
            WHEN b."mostRecentBookingAt" IS NOT NULL AND (e."mostRecentEnquiryAt" IS NULL OR b."mostRecentBookingAt" >= e."mostRecentEnquiryAt")
              THEN COALESCE(NULLIF(b."latestBookingEmail", ''), e."latestEnquiryEmail")
            ELSE COALESCE(e."latestEnquiryEmail", NULLIF(b."latestBookingEmail", ''))
          END AS "email",
          COALESCE(b."totalBookings", 0)::bigint AS "totalBookings",
          COALESCE(e."totalEnquiries", 0)::bigint AS "totalEnquiries",
          b."mostRecentBookingAt",
          e."mostRecentEnquiryAt",
          b."latestBookingStatus",
          GREATEST(
            COALESCE(b."mostRecentBookingAt", to_timestamp(0)),
            COALESCE(e."mostRecentEnquiryAt", to_timestamp(0))
          ) AS "latestActivityAt"
        FROM booking_agg b
        FULL OUTER JOIN enquiry_agg e
          ON b."normalizedPhone" = e."normalizedPhone"
      ),
      email_phones AS (
        SELECT LOWER(TRIM("email")) AS "lowerEmail", COUNT(DISTINCT "normalizedPhone") AS "phoneCount"
        FROM combined
        WHERE "email" IS NOT NULL AND TRIM("email") <> ''
        GROUP BY LOWER(TRIM("email"))
      ),
      enriched AS (
        SELECT
          c.*,
          COALESCE(ep."phoneCount" > 1, false) AS "hasSharedEmailConflict"
        FROM combined c
        LEFT JOIN email_phones ep
          ON LOWER(TRIM(c."email")) = ep."lowerEmail"
      )
      SELECT
        c.*,
        COUNT(*) OVER()::bigint AS "totalCount"
      FROM enriched c
      ${whereClause}
      ORDER BY ${orderExpr}
      LIMIT ${query.pageSize}::int
      OFFSET ${offset}::int
    `);

    const total = Number(rows[0]?.totalCount ?? 0);
    return { rows, total };
  },

  async findByPhoneForAdmin(normalizedPhone: string) {
    return prisma.$transaction(async (tx) => {
      const [bookings, enquiries] = await Promise.all([
        tx.booking.findMany({
          where: { normalizedPhone },
          orderBy: { submittedAt: "desc" },
          select: {
            id: true,
            referenceNumber: true,
            bookingModel: true,
            status: true,
            statusUpdatedAt: true,
            submittedAt: true,
            fullName: true,
            countryIso: true,
            countryCallingCode: true,
            mobileNumber: true,
            normalizedPhone: true,
            email: true,
            eventType: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
            venue: true,
            staffCount: true,
            notes: true,
            quotedAmountInr: true,
            quotationNotes: true,
            quotationSnapshot: true,
            notificationStatus: true,
            notificationAttempts: true,
            notificationLastAttemptAt: true,
            notificationNextAttemptAt: true,
            notificationSentAt: true,
            notificationLastError: true,
            services: { select: { id: true, serviceNameSnapshot: true } },
            staffSelections: {
              select: { id: true, staffNameSnapshot: true, consultancyPriceSnapshot: true },
            },
            packageSelections: {
              select: { id: true, packageNameSnapshot: true, quantity: true, unitPriceInrSnapshot: true },
            },
            statusHistory: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                fromStatus: true,
                toStatus: true,
                note: true,
                changedBy: true,
                createdAt: true,
              },
            },
            assignments: {
              orderBy: { assignedAt: "desc" },
              select: {
                id: true,
                bookingId: true,
                staffProfileId: true,
                status: true,
                eventStartAt: true,
                eventEndAt: true,
                assignedBy: true,
                notes: true,
                assignedAt: true,
                replacedByAssignmentId: true,
                replacedAt: true,
                replacementReason: true,
                replacedBy: true,
                // Strictly public-safe staff fields ONLY (never internalSalaryInr or commissionPercentOverride).
                staffProfile: {
                  select: {
                    code: true,
                    displayName: true,
                    photoUrl: true,
                    specialization: true,
                  },
                },
              },
            },
          },
        }),
        tx.enquiry.findMany({
          where: { normalizedPhone },
          orderBy: { submittedAt: "desc" },
          select: {
            id: true,
            referenceNumber: true,
            fullName: true,
            normalizedPhone: true,
            email: true,
            message: true,
            status: true,
            submittedAt: true,
            statusUpdatedAt: true,
          },
        }),
      ]);

      if (bookings.length === 0 && enquiries.length === 0) {
        return null;
      }

      const emails = [
        ...new Set(
          [
            ...bookings.map((b) => b.email?.trim().toLowerCase()),
            ...enquiries.map((e) => e.email?.trim().toLowerCase()),
          ].filter((e): e is string => Boolean(e)),
        ),
      ];

      let sharedEmailPhonesCount = 0;
      if (emails.length > 0) {
        const [otherBookingPhones, otherEnquiryPhones] = await Promise.all([
          tx.booking.findMany({
            where: {
              normalizedPhone: { not: normalizedPhone },
              email: { in: emails, mode: "insensitive" },
            },
            distinct: ["normalizedPhone"],
            select: { normalizedPhone: true },
          }),
          tx.enquiry.findMany({
            where: {
              normalizedPhone: { not: normalizedPhone },
              email: { in: emails, mode: "insensitive" },
            },
            distinct: ["normalizedPhone"],
            select: { normalizedPhone: true },
          }),
        ]);
        const distinctOtherPhones = new Set([
          ...otherBookingPhones.map((p) => p.normalizedPhone),
          ...otherEnquiryPhones.map((p) => p.normalizedPhone),
        ]);
        sharedEmailPhonesCount = distinctOtherPhones.size;
      }

      return { bookings, enquiries, sharedEmailPhonesCount };
    });
  },
};
