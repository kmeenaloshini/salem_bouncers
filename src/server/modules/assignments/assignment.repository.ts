import { Prisma } from "@prisma/client";
import {
  InvalidBookingIntervalError,
  parseBookingEventInterval,
} from "@/lib/booking-interval";
import { prisma } from "@/server/db/prisma";
import { notFound, validationError } from "@/server/lib/errors";
import { findUnavailableStaffIdsForInterval } from "@/server/modules/bookings/booking.repository";

function parseIntervalOrThrowValidation(booking: {
  eventDate: Date;
  endDate: Date | null;
  startTime: string;
  durationLabel: string;
}) {
  try {
    return parseBookingEventInterval(booking);
  } catch (err) {
    if (err instanceof InvalidBookingIntervalError) {
      throw validationError({ durationLabel: err.message });
    }
    throw err;
  }
}

const ASSIGNMENT_SELECT = {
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
  staffProfile: {
    select: {
      code: true,
      displayName: true,
      photoUrl: true,
      specialization: true,
    },
  },
} as const;

function isPgConflictError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: string }).code;
  const msg = error.message || "";
  return code === "23P01" || code === "23505" || msg.includes("23P01") || msg.includes("BookingAssignment_no_overlap_excl");
}

export const assignmentRepository = {
  async checkBookingAvailability(bookingId: string) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        eventDate: true,
        endDate: true,
        startTime: true,
        durationLabel: true,
        staffCount: true,
        services: {
          select: { serviceId: true, serviceNameSnapshot: true },
        },
        staffSelections: {
          select: { staffProfileId: true },
        },
        assignments: {
          where: { status: "ACTIVE" },
          select: { staffProfileId: true },
        },
      },
    });
    if (!booking) return null;

    const interval = parseIntervalOrThrowValidation(booking);
    const requiredServiceIds = new Set(booking.services.map((s) => s.serviceId));
    const requestedStaffIds = new Set(booking.staffSelections.map((s) => s.staffProfileId));
    const alreadyAssignedIds = new Set(booking.assignments.map((a) => a.staffProfileId));

    const allStaff = await prisma.staffProfile.findMany({
      orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
      select: {
        id: true,
        code: true,
        displayName: true,
        photoUrl: true,
        serviceCategory: true,
        specialization: true,
        isActive: true,
        services: {
          where: { service: { isActive: true } },
          select: {
            service: { select: { id: true, slug: true, name: true } },
          },
        },
      },
    });

    const conflicts = await findUnavailableStaffIdsForInterval(
      prisma,
      allStaff.map((st) => st.id),
      interval,
      bookingId,
    );

    const staff = allStaff.map((st) => {
      const reasons: string[] = [];
      if (!st.isActive) {
        reasons.push("Staff profile is inactive.");
      }

      if (requiredServiceIds.size > 0) {
        const hasCompatibleService = st.services.some((link) => requiredServiceIds.has(link.service.id));
        if (!hasCompatibleService) {
          reasons.push("Not associated with any of the booking's required services.");
        }
      }

      const isAlreadyAssigned = alreadyAssignedIds.has(st.id);
      if (isAlreadyAssigned) {
        reasons.push("Already assigned to this booking.");
      }

      const conflictMessage = conflicts.get(st.id);
      if (conflictMessage) {
        reasons.push(conflictMessage);
      }

      return {
        id: st.id,
        code: st.code,
        displayName: st.displayName,
        photoUrl: st.photoUrl,
        serviceCategory: st.serviceCategory,
        specialization: st.specialization,
        isActive: st.isActive,
        services: st.services.map((link) => link.service),
        isRequestedByCustomer: requestedStaffIds.has(st.id),
        isAlreadyAssigned,
        isAvailable: reasons.length === 0,
        unavailableReasons: reasons,
      };
    });

    return {
      bookingId: booking.id,
      referenceNumber: booking.referenceNumber,
      status: booking.status,
      eventDate: interval.eventDateStr,
      endDate: interval.endDateStr,
      startTime: booking.startTime,
      endTimeDisplay: interval.endTimeDisplay,
      durationLabel: booking.durationLabel,
      isMultiDay: interval.isMultiDay,
      eventStartAt: interval.startAt.toISOString(),
      eventEndAt: interval.endAt.toISOString(),
      staffCount: booking.staffCount,
      requiredServices: booking.services.map((s) => s.serviceNameSnapshot),
      requestedStaffIds: [...requestedStaffIds],
      staff,
    };
  },

  async listBookingAssignments(bookingId: string) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        staffCount: true,
        assignments: {
          select: ASSIGNMENT_SELECT,
          orderBy: { assignedAt: "desc" },
        },
      },
    });
    if (!booking) return null;

    return {
      bookingId: booking.id,
      referenceNumber: booking.referenceNumber,
      status: booking.status,
      staffCount: booking.staffCount,
      activeAssignments: booking.assignments.filter((a) => a.status === "ACTIVE"),
      historyAssignments: booking.assignments.filter((a) => a.status !== "ACTIVE"),
    };
  },

  async assignStaffToBooking(params: {
    bookingId: string;
    staffIds: string[];
    notes?: string;
    markStaffAssigned: boolean;
    adminId: string;
  }) {
    const uniqueStaffIds = [...new Set(params.staffIds)].sort();

    try {
      return await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: params.bookingId },
          select: {
            id: true,
            referenceNumber: true,
            status: true,
            staffCount: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
            services: { select: { serviceId: true } },
          },
        });
        if (!booking) throw notFound("Booking not found.");

        if (booking.status === "CANCELLED" || booking.status === "COMPLETED") {
          throw validationError({
            staffIds: `Cannot assign staff to a ${booking.status} booking.`,
          });
        }

        if (
          params.markStaffAssigned &&
          booking.status !== "CONFIRMED" &&
          booking.status !== "STAFF_ASSIGNED"
        ) {
          throw validationError({
            markStaffAssigned: "Booking must be Confirmed before moving status to Staff Assigned.",
          });
        }

        // Lock target staff rows in deterministic order to serialize concurrent assignments.
        await tx.$queryRaw(
          Prisma.sql`SELECT "id" FROM "StaffProfile" WHERE "id" IN (${Prisma.join(
            uniqueStaffIds.map((id) => Prisma.sql`${id}::uuid`),
          )}) ORDER BY "id" FOR UPDATE`,
        );

        const staffRows = await tx.staffProfile.findMany({
          where: { id: { in: uniqueStaffIds } },
          select: {
            id: true,
            displayName: true,
            isActive: true,
            services: {
              where: { service: { isActive: true } },
              select: { serviceId: true },
            },
          },
        });

        if (staffRows.length !== uniqueStaffIds.length) {
          throw validationError({ staffIds: "One or more selected staff profiles do not exist." });
        }

        const interval = parseIntervalOrThrowValidation(booking);
        const requiredServiceIds = new Set(booking.services.map((s) => s.serviceId));

        for (const st of staffRows) {
          if (!st.isActive) {
            throw validationError({ staffIds: `${st.displayName} is inactive and cannot be assigned.` });
          }
          if (requiredServiceIds.size > 0) {
            const matches = st.services.some((link) => requiredServiceIds.has(link.serviceId));
            if (!matches) {
              throw validationError({
                staffIds: `${st.displayName} is not associated with the required services for this booking.`,
              });
            }
          }
        }

        // Duplicate active assignment on same booking
        const existingSameBooking = await tx.bookingAssignment.findMany({
          where: {
            bookingId: params.bookingId,
            staffProfileId: { in: uniqueStaffIds },
            status: "ACTIVE",
          },
          select: { staffProfile: { select: { displayName: true } } },
        });
        if (existingSameBooking.length > 0) {
          throw validationError({
            staffIds: `${existingSameBooking[0].staffProfile.displayName} is already assigned to this booking.`,
          });
        }

        // Overlapping unavailability, active assignments, and reserving staff selections (with 1-hour buffer)
        const conflicts = await findUnavailableStaffIdsForInterval(
          tx,
          uniqueStaffIds,
          interval,
          params.bookingId,
        );
        if (conflicts.size > 0) {
          const firstConflict =
            conflicts.values().next().value ??
            "One or more selected staff members are unavailable.";
          throw validationError({ staffIds: firstConflict });
        }

        for (const staffProfileId of uniqueStaffIds) {
          await tx.bookingAssignment.create({
            data: {
              bookingId: params.bookingId,
              staffProfileId,
              status: "ACTIVE",
              eventStartAt: interval.startAt,
              eventEndAt: interval.endAt,
              assignedBy: params.adminId,
              notes: params.notes ?? null,
            },
          });
        }

        if (params.markStaffAssigned && booking.status === "CONFIRMED") {
          const activeCount = await tx.bookingAssignment.count({
            where: { bookingId: params.bookingId, status: "ACTIVE" },
          });
          if (activeCount < booking.staffCount) {
            throw validationError({
              markStaffAssigned: `Assign at least ${booking.staffCount} staff member(s) before moving status to Staff Assigned.`,
            });
          }

          await tx.booking.update({
            where: { id: params.bookingId },
            data: {
              status: "STAFF_ASSIGNED",
              statusUpdatedAt: new Date(),
              statusHistory: {
                create: {
                  fromStatus: "CONFIRMED",
                  toStatus: "STAFF_ASSIGNED",
                  note: `Assigned ${uniqueStaffIds.length} staff member(s): ${staffRows.map((s) => s.displayName).join(", ")}.`,
                  changedBy: params.adminId,
                },
              },
            },
          });
        }

        const updated = await tx.booking.findUnique({
          where: { id: params.bookingId },
          select: {
            id: true,
            referenceNumber: true,
            status: true,
            staffCount: true,
            assignments: { select: ASSIGNMENT_SELECT, orderBy: { assignedAt: "desc" } },
          },
        });
        return updated!;
      });
    } catch (error) {
      if (isPgConflictError(error)) {
        throw validationError({
          staffIds: "Staff assignment conflicts with another active assignment for the same time interval.",
        });
      }
      throw error;
    }
  },

  async replaceBookingAssignment(params: {
    bookingId: string;
    assignmentId: string;
    replacementStaffId: string;
    reason?: string;
    adminId: string;
  }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: params.bookingId },
          select: {
            id: true,
            status: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
            services: { select: { serviceId: true } },
          },
        });
        if (!booking) throw notFound("Booking not found.");
        if (booking.status === "CANCELLED" || booking.status === "COMPLETED") {
          throw validationError({
            replacementStaffId: `Cannot replace staff on a ${booking.status} booking.`,
          });
        }

        const existingAssignment = await tx.bookingAssignment.findFirst({
          where: { id: params.assignmentId, bookingId: params.bookingId },
          select: { id: true, staffProfileId: true, status: true },
        });
        if (!existingAssignment) throw notFound("Assignment record not found.");
        if (existingAssignment.status !== "ACTIVE") {
          throw validationError({
            assignmentId: "Only active assignments can be replaced.",
          });
        }
        if (existingAssignment.staffProfileId === params.replacementStaffId) {
          throw validationError({
            replacementStaffId: "Select a different staff member as the replacement.",
          });
        }

        const lockIds = [existingAssignment.staffProfileId, params.replacementStaffId].sort();
        await tx.$queryRaw(
          Prisma.sql`SELECT "id" FROM "StaffProfile" WHERE "id" IN (${Prisma.join(
            lockIds.map((id) => Prisma.sql`${id}::uuid`),
          )}) ORDER BY "id" FOR UPDATE`,
        );

        const replacement = await tx.staffProfile.findUnique({
          where: { id: params.replacementStaffId },
          select: {
            id: true,
            displayName: true,
            isActive: true,
            services: {
              where: { service: { isActive: true } },
              select: { serviceId: true },
            },
          },
        });
        if (!replacement) {
          throw validationError({ replacementStaffId: "Replacement staff profile not found." });
        }
        if (!replacement.isActive) {
          throw validationError({
            replacementStaffId: `${replacement.displayName} is inactive and cannot be assigned.`,
          });
        }

        const requiredServiceIds = new Set(booking.services.map((s) => s.serviceId));
        if (requiredServiceIds.size > 0) {
          const matches = replacement.services.some((link) => requiredServiceIds.has(link.serviceId));
          if (!matches) {
            throw validationError({
              replacementStaffId: `${replacement.displayName} is not associated with the required services for this booking.`,
            });
          }
        }

        const alreadyAssigned = await tx.bookingAssignment.findFirst({
          where: {
            bookingId: params.bookingId,
            staffProfileId: params.replacementStaffId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
        if (alreadyAssigned) {
          throw validationError({
            replacementStaffId: `${replacement.displayName} is already actively assigned to this booking.`,
          });
        }

        const interval = parseIntervalOrThrowValidation(booking);

        const conflicts = await findUnavailableStaffIdsForInterval(
          tx,
          [params.replacementStaffId],
          interval,
          params.bookingId,
        );
        const conflictMsg = conflicts.get(params.replacementStaffId);
        if (conflictMsg) {
          throw validationError({ replacementStaffId: conflictMsg });
        }

        const createdReplacement = await tx.bookingAssignment.create({
          data: {
            bookingId: params.bookingId,
            staffProfileId: params.replacementStaffId,
            status: "ACTIVE",
            eventStartAt: interval.startAt,
            eventEndAt: interval.endAt,
            assignedBy: params.adminId,
            notes: params.reason ? `Replacement: ${params.reason}` : null,
          },
          select: { id: true },
        });

        await tx.bookingAssignment.update({
          where: { id: existingAssignment.id },
          data: {
            status: "REPLACED",
            replacedByAssignmentId: createdReplacement.id,
            replacedAt: new Date(),
            replacementReason: params.reason ?? null,
            replacedBy: params.adminId,
          },
        });

        const updated = await tx.booking.findUnique({
          where: { id: params.bookingId },
          select: {
            id: true,
            referenceNumber: true,
            status: true,
            staffCount: true,
            assignments: { select: ASSIGNMENT_SELECT, orderBy: { assignedAt: "desc" } },
          },
        });
        return updated!;
      });
    } catch (error) {
      if (isPgConflictError(error)) {
        throw validationError({
          replacementStaffId: "Replacement staff conflicts with another active assignment for the same time interval.",
        });
      }
      throw error;
    }
  },
};
