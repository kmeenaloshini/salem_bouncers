
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth/admin-guard";
import { prisma } from "@/server/db/prisma";
import { readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import { assignmentAdminService } from "@/server/modules/assignments/assignment.admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * GET /api/admin/availability/assignments
 *
 * Returns active and historical booking assignments
 * in the format expected by AvailabilityPage.
 */
export async function GET(request: NextRequest) {
  return withApiHandler(
    "admin.availability.assignments.list",
    async (req, { log }) => {
      await requireAdmin(req);

      const rows = await prisma.bookingAssignment.findMany({
        where: {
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
          staffProfile: {
            select: {
              displayName: true,
              code: true,
            },
          },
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
      });

      const assignments = rows.map((item) => ({
        id: item.id,
        staffId: item.staffProfileId,
        staffName: item.staffProfile.displayName,
        staffCode: item.staffProfile.code,
        bookingId: item.bookingId,
        bookingReference: item.booking.referenceNumber,
        customer: item.booking.fullName,
        service: item.booking.eventType,
        startAt:
          item.eventStartAt?.toISOString() ??
          item.booking.eventDate.toISOString(),
        endAt:
          item.eventEndAt?.toISOString() ??
          item.booking.endDate?.toISOString() ??
          item.booking.eventDate.toISOString(),
        location: item.booking.venue,
        notes: item.notes,
        assignedAt: item.assignedAt.toISOString(),
        status:
          item.status === "ACTIVE"
            ? "ASSIGNED"
            : item.status === "REPLACED"
              ? "REMOVED"
              : "REMOVED",
      }));

      log.info("admin availability assignments loaded", {
        assignmentCount: assignments.length,
        activeCount: assignments.filter(
          (item) => item.status === "ASSIGNED",
        ).length,
      });

      return NextResponse.json({
        assignments,
      });
    },
  )(request);
}

/**
 * POST /api/admin/availability/assignments
 *
 * Assigns one staff member to an existing booking.
 *
 * The booking's saved event interval is authoritative.
 */
export async function POST(request: NextRequest) {
  return withApiHandler(
    "admin.availability.assignments.create",
    async (req, { log }) => {
      assertAllowedOrigin(req.headers);

      const admin = await requireAdmin(req);
      const rawBody = await readJsonBody(req, 16_384);
      const body = (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {}) as Record<string, unknown>;

      const bookingId = String(body.bookingId ?? "").trim();

      const rawStaffIds: unknown[] = Array.isArray(body.staffIds)
        ? body.staffIds
        : [body.staffId];

      const staffIds = [
        ...new Set(
          rawStaffIds
            .filter(
              (id): id is string =>
                typeof id === "string" && id.trim().length > 0,
            )
            .map((id) => id.trim()),
        ),
      ];

      const notes = String(body.notes ?? "").trim();

      if (!UUID_REGEX.test(bookingId)) {
        return NextResponse.json(
          {
            error:
              "Select an existing customer booking before assigning staff.",
          },
          { status: 400 },
        );
      }

      if (
        staffIds.length === 0 ||
        staffIds.some((id) => !UUID_REGEX.test(id))
      ) {
        return NextResponse.json(
          { error: "Select valid active staff members." },
          { status: 400 },
        );
      }

      if (notes.length > 500) {
        return NextResponse.json(
          { error: "Assignment notes must not exceed 500 characters." },
          { status: 400 },
        );
      }

      const booking = await prisma.booking.findUnique({
        where: {
          id: bookingId,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!booking) {
        return NextResponse.json(
          { error: "Booking not found." },
          { status: 404 },
        );
      }

      if (
        booking.status === "CANCELLED" ||
        booking.status === "COMPLETED"
      ) {
        return NextResponse.json(
          {
            error: `Cannot assign staff to a ${booking.status} booking.`,
          },
          { status: 400 },
        );
      }

      // Use the existing assignment service.
      // It checks staff activity, required services,
      // unavailability and overlapping assignments.
      const result = await assignmentAdminService.assignStaff(
        bookingId,
        {
          staffIds,
          notes: notes || undefined,
          markStaffAssigned: false,
        },
        admin,
        log,
      );

      const assignments = result.activeAssignments.map((item) => ({
        id: item.id,
        staffId: item.staffProfileId,
        staffName: item.staffName,
        staffCode: item.staffCode,
        bookingId: item.bookingId,
        startAt: item.eventStartAt,
        endAt: item.eventEndAt,
        notes: item.notes,
        status: "ASSIGNED",
      }));

      return NextResponse.json(
        {
          message: "Staff assigned successfully.",
          assignments,
          booking: {
            id: result.bookingId,
            referenceNumber: result.referenceNumber,
            status: result.status,
          },
        },
        { status: 201 },
      );
    },
  )(request);
}

/**
 * PATCH /api/admin/availability/assignments
 *
 * Removes an active assignment without deleting its history.
 */
export async function PATCH(request: NextRequest) {
  return withApiHandler(
    "admin.availability.assignments.update",
    async (req, { log }) => {
      assertAllowedOrigin(req.headers);

      const admin = await requireAdmin(req);
      const rawBody = await readJsonBody(req, 16_384);
      const body = (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {}) as Record<string, unknown>;

      const id = String(body.id ?? "").trim();
      const action = String(body.action ?? "").toLowerCase();

      if (!UUID_REGEX.test(id)) {
        return NextResponse.json(
          { error: "Invalid assignment ID." },
          { status: 400 },
        );
      }

      if (action !== "remove") {
        return NextResponse.json(
          {
            error:
              "Invalid action. Only remove is supported here. Use the booking replacement API to replace staff.",
          },
          { status: 400 },
        );
      }

      const assignment =
        await prisma.bookingAssignment.findUnique({
          where: {
            id,
          },
          select: {
            id: true,
            bookingId: true,
            staffProfileId: true,
            status: true,
            staffProfile: {
              select: {
                displayName: true,
              },
            },
          },
        });

      if (!assignment) {
        return NextResponse.json(
          { error: "Assignment not found." },
          { status: 404 },
        );
      }

      if (assignment.status !== "ACTIVE") {
        return NextResponse.json(
          {
            error: "This assignment is no longer active.",
          },
          { status: 409 },
        );
      }

      const updated = await prisma.bookingAssignment.update({
        where: {
          id,
        },
        data: {
          status: "CANCELLED",
        },
        select: {
          id: true,
          status: true,
          bookingId: true,
          staffProfileId: true,
        },
      });

      log.info("admin booking assignment removed", {
        assignmentId: updated.id,
        bookingId: updated.bookingId,
        staffProfileId: updated.staffProfileId,
        staffName: assignment.staffProfile.displayName,
        adminId: admin.adminId,
      });

      return NextResponse.json({
        message: "Assignment removed successfully.",
        assignment: {
          id: updated.id,
          bookingId: updated.bookingId,
          staffId: updated.staffProfileId,
          status: "REMOVED",
        },
      });
    },
  )(request);
}
