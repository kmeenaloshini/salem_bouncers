import type { Prisma } from "@prisma/client";
import {
  buildIstDate,
  formatIstDateTime,
  intervalsOverlap,
  parseAvailabilityInterval,
  parseBookingEventInterval,
} from "@/lib/booking-interval";
import { prisma } from "@/server/db/prisma";
import { validationError } from "@/server/lib/errors";
import type {
  AdminAvailabilityCreateInput,
  AdminAvailabilityListQuery,
} from "./availability.admin.schema";

const AVAILABILITY_SELECT = {
  id: true,
  staffProfileId: true,
  date: true,
  endDate: true,
  isFullDay: true,
  startTime: true,
  endTime: true,
  startAt: true,
  endAt: true,
  reason: true,
  isActive: true,
  createdBy: true,
  cancelledBy: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  staffProfile: {
    select: {
      code: true,
      displayName: true,
      isActive: true,
    },
  },
} as const;

export const availabilityRepository = {
  async listForAdmin(query: AdminAvailabilityListQuery) {
    const where: Prisma.StaffUnavailabilityWhereInput = {};
    if (query.staffProfileId) where.staffProfileId = query.staffProfileId;
    if (!query.includeCancelled) where.isActive = true;
    if (query.from) {
      where.endAt = { gte: buildIstDate(query.from, 0, 0, 0) };
    }
    if (query.to) {
      where.startAt = { lte: buildIstDate(query.to, 23, 59, 59) };
    }

    const [items, staffOptions] = await prisma.$transaction([
      prisma.staffUnavailability.findMany({
        where,
        select: AVAILABILITY_SELECT,
        orderBy: [{ startAt: "asc" }, { createdAt: "desc" }],
      }),
      prisma.staffProfile.findMany({
        orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
        select: {
          id: true,
          code: true,
          displayName: true,
          serviceCategory: true,
          isActive: true,
        },
      }),
    ]);

    return { items, staffOptions };
  },

  async createForAdmin(input: AdminAvailabilityCreateInput, adminId: string) {
    const { startAt, endAt } = parseAvailabilityInterval(input);

    return prisma.$transaction(async (tx) => {
      const staff = await tx.staffProfile.findUnique({
        where: { id: input.staffProfileId },
        select: { id: true, displayName: true },
      });
      if (!staff) {
        throw validationError({ staffProfileId: "Selected staff profile does not exist." });
      }

      const overlapping = await tx.staffUnavailability.findFirst({
        where: {
          staffProfileId: input.staffProfileId,
          isActive: true,
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { id: true },
      });
      if (overlapping) {
        throw validationError({
          date: `${staff.displayName} already has an active unavailability block overlapping this time range.`,
        });
      }

      const activeAssignments = await tx.bookingAssignment.findMany({
        where: {
          staffProfileId: input.staffProfileId,
          status: "ACTIVE",
          booking: { status: { notIn: ["CANCELLED", "COMPLETED"] } },
        },
        select: {
          eventStartAt: true,
          eventEndAt: true,
          booking: {
            select: {
              referenceNumber: true,
              eventDate: true,
              endDate: true,
              startTime: true,
              durationLabel: true,
            },
          },
        },
      });
      for (const assigned of activeAssignments) {
        const assignedInterval =
          assigned.eventStartAt && assigned.eventEndAt
            ? { startAt: assigned.eventStartAt, endAt: assigned.eventEndAt }
            : parseBookingEventInterval(assigned.booking);
        if (intervalsOverlap(startAt, endAt, assignedInterval.startAt, assignedInterval.endAt)) {
          throw validationError({
            date: `${staff.displayName} has an active assignment (${assigned.booking.referenceNumber}, ${formatIstDateTime(assignedInterval.startAt)} – ${formatIstDateTime(assignedInterval.endAt)}). Replace that assignment before marking unavailable.`,
          });
        }
      }

      return tx.staffUnavailability.create({
        data: {
          staffProfileId: input.staffProfileId,
          date: new Date(`${input.date}T00:00:00.000Z`),
          endDate: input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : null,
          isFullDay: input.isFullDay,
          startTime: input.isFullDay ? null : input.startTime,
          endTime: input.isFullDay ? null : input.endTime,
          startAt,
          endAt,
          reason: input.reason ?? null,
          isActive: true,
          createdBy: adminId,
        },
        select: AVAILABILITY_SELECT,
      });
    });
  },

  async updateForAdmin(id: string, input: AdminAvailabilityCreateInput) {
    const { startAt, endAt } = parseAvailabilityInterval(input);

    return prisma.$transaction(async (tx) => {
      const current = await tx.staffUnavailability.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!current) return null;

      const staff = await tx.staffProfile.findUnique({
        where: { id: input.staffProfileId },
        select: { id: true, displayName: true },
      });
      if (!staff) {
        throw validationError({ staffProfileId: "Selected staff profile does not exist." });
      }

      const overlapping = await tx.staffUnavailability.findFirst({
        where: {
          id: { not: id },
          staffProfileId: input.staffProfileId,
          isActive: true,
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { id: true },
      });
      if (overlapping) {
        throw validationError({
          date: `${staff.displayName} already has another active unavailability block overlapping this time range.`,
        });
      }

      const activeAssignments = await tx.bookingAssignment.findMany({
        where: {
          staffProfileId: input.staffProfileId,
          status: "ACTIVE",
          booking: { status: { notIn: ["CANCELLED", "COMPLETED"] } },
        },
        select: {
          eventStartAt: true,
          eventEndAt: true,
          booking: {
            select: {
              referenceNumber: true,
              eventDate: true,
              endDate: true,
              startTime: true,
              durationLabel: true,
            },
          },
        },
      });
      for (const assigned of activeAssignments) {
        const assignedInterval =
          assigned.eventStartAt && assigned.eventEndAt
            ? { startAt: assigned.eventStartAt, endAt: assigned.eventEndAt }
            : parseBookingEventInterval(assigned.booking);
        if (intervalsOverlap(startAt, endAt, assignedInterval.startAt, assignedInterval.endAt)) {
          throw validationError({
            date: `${staff.displayName} has an active assignment (${assigned.booking.referenceNumber}, ${formatIstDateTime(assignedInterval.startAt)} – ${formatIstDateTime(assignedInterval.endAt)}). Replace that assignment before marking unavailable.`,
          });
        }
      }

      return tx.staffUnavailability.update({
        where: { id },
        data: {
          staffProfileId: input.staffProfileId,
          date: new Date(`${input.date}T00:00:00.000Z`),
          endDate: input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : null,
          isFullDay: input.isFullDay,
          startTime: input.isFullDay ? null : input.startTime,
          endTime: input.isFullDay ? null : input.endTime,
          startAt,
          endAt,
          reason: input.reason ?? null,
        },
        select: AVAILABILITY_SELECT,
      });
    });
  },

  async setActiveForAdmin(id: string, isActive: boolean, adminId: string) {
    const current = await prisma.staffUnavailability.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!current) return null;

    return prisma.staffUnavailability.update({
      where: { id },
      data: {
        isActive,
        cancelledBy: isActive ? null : adminId,
        cancelledAt: isActive ? null : new Date(),
      },
      select: AVAILABILITY_SELECT,
    });
  },
};
