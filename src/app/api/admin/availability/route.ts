
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { prisma } from "@/server/db/prisma";
import { readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getDate(value: unknown): Date {
  if (typeof value !== "string" && typeof value !== "number") {
    return new Date(NaN);
  }

  return new Date(value);
}

function isValidInterval(startAt: Date, endAt: Date) {
  return (
    Number.isFinite(startAt.getTime()) &&
    Number.isFinite(endAt.getTime()) &&
    startAt < endAt
  );
}

function getDateOnly(value: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return new Date(
    Date.UTC(
      Number(get("year")),
      Number(get("month")) - 1,
      Number(get("day")),
    ),
  );
}

function getTimeInIst(value: Date): string {
  return value.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/**
 * GET /api/admin/availability
 *
 * Loads active staff, bookings and manual unavailable periods.
 */
export async function GET(request: NextRequest) {
  return withApiHandler(
    "admin.availability.list",
    async (req, { requestId, log }) => {
      await requireAdmin(req);

      const [
        staffRows,
        bookingRows,
        unavailableRows,
        assignmentRows,
      ] = await Promise.all([
        prisma.staffProfile.findMany({
          where: {
            isActive: true,
          },
          orderBy: {
            displayName: "asc",
          },
          select: {
            id: true,
            code: true,
            displayName: true,
            serviceCategory: true,
            gender: true,
            heightCm: true,
            weightKg: true,
            experienceYears: true,
            specialization: true,
            languages: true,
            location: true,
            consultancyPriceInr: true,
            photoUrl: true,
            isActive: true,
            isAvailableForConsultancy: true,
          },
        }),

        prisma.booking.findMany({
          where: {
            status: {
              notIn: ["CANCELLED", "COMPLETED"],
            },
          },
          orderBy: [
            { eventDate: "desc" },
            { createdAt: "desc" },
          ],
          select: {
            id: true,
            referenceNumber: true,
            fullName: true,
            eventType: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
            venue: true,
            status: true,
            staffCount: true,
          },
        }),

        prisma.staffUnavailability.findMany({
          where: {
            isActive: true,
          },
          orderBy: {
            startAt: "asc",
          },
          select: {
            id: true,
            staffProfileId: true,
            startAt: true,
            endAt: true,
            reason: true,
            isFullDay: true,
            startTime: true,
            endTime: true,
            isActive: true,
          },
        }),

        prisma.bookingAssignment.findMany({
          where: {
            status: "ACTIVE",
            booking: {
              status: {
                notIn: ["CANCELLED", "COMPLETED"],
              },
            },
          },
          orderBy: {
            assignedAt: "desc",
          },
          select: {
            id: true,
            bookingId: true,
            staffProfileId: true,
            status: true,
            eventStartAt: true,
            eventEndAt: true,
            notes: true,
            assignedAt: true,
            booking: {
              select: {
                referenceNumber: true,
                fullName: true,
                eventType: true,
                eventDate: true,
                endDate: true,
                startTime: true,
                durationLabel: true,
                venue: true,
              },
            },
          },
        }),
      ]);

      const staff = staffRows.map((person) => ({
        id: person.id,
        name: person.displayName,
        code: person.code,
        service: person.serviceCategory,
        gender: person.gender,
        height: String(person.heightCm),
        weight: person.weightKg !== null ? String(person.weightKg) : "",
        exp: person.experienceYears,
        spec: person.specialization ?? "",
        lang: person.languages ?? "",
        loc: person.location ?? "",
        price: person.consultancyPriceInr,
        photoUrl: person.photoUrl,
        isActive: person.isActive,
        isAvailableForConsultancy:
          person.isAvailableForConsultancy,
      }));

      const bookings = bookingRows.map((booking) => ({
        id: booking.id,
        referenceNumber: booking.referenceNumber,
        customer: booking.fullName,
        service: booking.eventType,
        date: booking.eventDate.toISOString(),
        endDate: booking.endDate?.toISOString() ?? null,
        startTime: booking.startTime,
        durationLabel: booking.durationLabel,
        location: booking.venue,
        status: booking.status,
        staffCount: booking.staffCount,
      }));

      const availability = unavailableRows.map((item) => ({
        id: item.id,
        staffId: item.staffProfileId,
        startAt: item.startAt.toISOString(),
        endAt: item.endAt.toISOString(),
        status: "UNAVAILABLE" as const,
        note: item.reason,
        isFullDay: item.isFullDay,
        isActive: item.isActive,
      }));

      const assignments = assignmentRows.map((item) => ({
        id: item.id,
        staffId: item.staffProfileId,
        bookingId: item.bookingId,
        startAt:
          item.eventStartAt?.toISOString() ??
          item.booking.eventDate.toISOString(),
        endAt:
          item.eventEndAt?.toISOString() ??
          item.booking.endDate?.toISOString() ??
          item.booking.eventDate.toISOString(),
        location: item.booking.venue,
        notes: item.notes,
        status: "ASSIGNED" as const,
        bookingReference: item.booking.referenceNumber,
        customer: item.booking.fullName,
        service: item.booking.eventType,
      }));

      log.info("admin availability data loaded", {
        staffCount: staff.length,
        bookingCount: bookings.length,
        unavailableCount: availability.length,
        assignmentCount: assignments.length,
      });

      return NextResponse.json({
        staff,
        bookings,
        availability,
        leaves: [],
        assignments,
      });
    },
  )(request);
}

/**
 * POST /api/admin/availability
 *
 * Creates a manual unavailable time block.
 */
export async function POST(request: NextRequest) {
  return withApiHandler(
    "admin.availability.create",
    async (req, { log }) => {
      assertAllowedOrigin(req.headers);

      const admin = await requireAdmin(req);
      const rawBody = await readJsonBody(req, 16_384);
      const body = (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {}) as Record<string, unknown>;

      const staffId = String(body.staffId ?? "").trim();
      const startAt = getDate(body.startAt);
      const endAt = getDate(body.endAt);
      const status = String(
        body.status ?? "UNAVAILABLE",
      ).toUpperCase();
      const reason = String(
        body.note ?? body.reason ?? "",
      ).trim();

      if (!UUID_REGEX.test(staffId)) {
        return NextResponse.json(
          { error: "Invalid staff member." },
          { status: 400 },
        );
      }

      if (!isValidInterval(startAt, endAt)) {
        return NextResponse.json(
          { error: "Enter a valid date and time range." },
          { status: 400 },
        );
      }

      if (status !== "UNAVAILABLE") {
        return NextResponse.json(
          {
            error:
              "Only UNAVAILABLE time blocks can be created. Staff are available by default.",
          },
          { status: 400 },
        );
      }

      if (reason.length > 500) {
        return NextResponse.json(
          { error: "Reason must not exceed 500 characters." },
          { status: 400 },
        );
      }

      const staff = await prisma.staffProfile.findFirst({
        where: {
          id: staffId,
          isActive: true,
        },
        select: {
          id: true,
          displayName: true,
        },
      });

      if (!staff) {
        return NextResponse.json(
          { error: "Active staff profile not found." },
          { status: 404 },
        );
      }

      const [assignmentConflict, unavailableConflict] =
        await Promise.all([
          prisma.bookingAssignment.findFirst({
            where: {
              staffProfileId: staffId,
              status: "ACTIVE",
              booking: {
                status: {
                  notIn: ["CANCELLED", "COMPLETED"],
                },
              },
              eventStartAt: {
                lt: endAt,
              },
              eventEndAt: {
                gt: startAt,
              },
            },
            select: {
              id: true,
            },
          }),

          prisma.staffUnavailability.findFirst({
            where: {
              staffProfileId: staffId,
              isActive: true,
              startAt: {
                lt: endAt,
              },
              endAt: {
                gt: startAt,
              },
            },
            select: {
              id: true,
            },
          }),
        ]);

      if (assignmentConflict) {
        return NextResponse.json(
          {
            error:
              "This staff member already has an active booking assignment during this period.",
          },
          { status: 409 },
        );
      }

      if (unavailableConflict) {
        return NextResponse.json(
          {
            error:
              "This staff member is already marked unavailable during this period.",
          },
          { status: 409 },
        );
      }

      const created = await prisma.staffUnavailability.create({
        data: {
          staffProfileId: staffId,
          date: getDateOnly(startAt),
          endDate: getDateOnly(endAt),
          startAt,
          endAt,
          startTime: getTimeInIst(startAt),
          endTime: getTimeInIst(endAt),
          isFullDay: false,
          reason: reason || null,
          isActive: true,
          createdBy: admin.adminId,
        },
      });

      log.info("admin staff unavailability created", {
        staffId,
        staffName: staff.displayName,
        unavailabilityId: created.id,
        adminId: admin.adminId,
      });

      return NextResponse.json(
        {
          message: "Unavailable period saved successfully.",
          availability: {
            id: created.id,
            staffId: created.staffProfileId,
            startAt: created.startAt.toISOString(),
            endAt: created.endAt.toISOString(),
            status: "UNAVAILABLE",
            note: created.reason,
          },
        },
        { status: 201 },
      );
    },
  )(request);
}

/**
 * DELETE /api/admin/availability
 *
 * Deactivates a manual unavailable period.
 * The record is preserved for history.
 */
export async function DELETE(request: NextRequest) {
  return withApiHandler(
    "admin.availability.delete",
    async (req, { log }) => {
      assertAllowedOrigin(req.headers);

      const admin = await requireAdmin(req);
      const rawBody = await readJsonBody(req, 16_384);
      const body = (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {}) as Record<string, unknown>;

      const id = String(body.id ?? "").trim();

      if (!UUID_REGEX.test(id)) {
        return NextResponse.json(
          { error: "Invalid unavailable period ID." },
          { status: 400 },
        );
      }

      const existing =
        await prisma.staffUnavailability.findUnique({
          where: { id },
          select: {
            id: true,
            isActive: true,
          },
        });

      if (!existing) {
        return NextResponse.json(
          { error: "Unavailable period not found." },
          { status: 404 },
        );
      }

      if (!existing.isActive) {
        return NextResponse.json({
          message: "Unavailable period is already inactive.",
        });
      }

      await prisma.staffUnavailability.update({
        where: { id },
        data: {
          isActive: false,
          cancelledBy: admin.adminId,
          cancelledAt: new Date(),
        },
      });

      log.info("admin staff unavailability cancelled", {
        unavailabilityId: id,
        adminId: admin.adminId,
      });

      return NextResponse.json({
        message: "Unavailable period removed successfully.",
      });
    },
  )(request);
}
