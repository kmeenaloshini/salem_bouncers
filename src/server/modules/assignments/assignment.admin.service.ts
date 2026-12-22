import type { AdminIdentity } from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type {
  AdminBookingAssignmentItem,
  AdminBookingAssignmentsData,
  AdminBookingAvailabilityData,
} from "@/types/booking-api";
import type { AdminAssignStaffInput, AdminReplaceStaffInput } from "./assignment.admin.schema";
import { assignmentRepository } from "./assignment.repository";

type RepoAssignmentRow = NonNullable<
  Awaited<ReturnType<typeof assignmentRepository.listBookingAssignments>>
>["activeAssignments"][number];

function toAssignmentItem(row: RepoAssignmentRow): AdminBookingAssignmentItem {
  return {
    id: row.id,
    bookingId: row.bookingId,
    staffProfileId: row.staffProfileId,
    staffName: row.staffProfile.displayName,
    staffCode: row.staffProfile.code,
    staffPhotoUrl: row.staffProfile.photoUrl,
    staffSpecialization: row.staffProfile.specialization,
    status: row.status,
    eventStartAt: row.eventStartAt?.toISOString() ?? null,
    eventEndAt: row.eventEndAt?.toISOString() ?? null,
    assignedBy: row.assignedBy,
    notes: row.notes,
    assignedAt: row.assignedAt.toISOString(),
    replacedByAssignmentId: row.replacedByAssignmentId,
    replacedAt: row.replacedAt?.toISOString() ?? null,
    replacementReason: row.replacementReason,
    replacedBy: row.replacedBy,
  };
}

function mapAssignmentsPayload(
  raw: NonNullable<Awaited<ReturnType<typeof assignmentRepository.listBookingAssignments>>>,
): AdminBookingAssignmentsData {
  return {
    bookingId: raw.bookingId,
    referenceNumber: raw.referenceNumber,
    status: raw.status,
    staffCount: raw.staffCount,
    activeAssignments: raw.activeAssignments.map(toAssignmentItem),
    historyAssignments: raw.historyAssignments.map(toAssignmentItem),
  };
}

export const assignmentAdminService = {
  async checkBookingAvailability(
    bookingId: string,
    log: Logger,
  ): Promise<AdminBookingAvailabilityData> {
    const data = await assignmentRepository.checkBookingAvailability(bookingId);
    if (!data) throw notFound("Booking not found.");

    log.info("admin booking availability checked", {
      bookingId: data.bookingId,
      referenceNumber: data.referenceNumber,
      availableCount: data.staff.filter((s) => s.isAvailable).length,
    });
    return data;
  },

  async listAssignments(bookingId: string, log: Logger): Promise<AdminBookingAssignmentsData> {
    const data = await assignmentRepository.listBookingAssignments(bookingId);
    if (!data) throw notFound("Booking not found.");

    log.info("admin booking assignments listed", {
      bookingId: data.bookingId,
      activeCount: data.activeAssignments.length,
    });
    return mapAssignmentsPayload(data);
  },

  async assignStaff(
    bookingId: string,
    input: AdminAssignStaffInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminBookingAssignmentsData> {
    const updated = await assignmentRepository.assignStaffToBooking({
      bookingId,
      staffIds: input.staffIds,
      notes: input.notes,
      markStaffAssigned: input.markStaffAssigned,
      adminId: admin.adminId,
    });

    log.info("admin staff assigned to booking", {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      assignedCount: input.staffIds.length,
      status: updated.status,
      adminId: admin.adminId,
    });

    return {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      status: updated.status,
      staffCount: updated.staffCount,
      activeAssignments: updated.assignments.filter((a) => a.status === "ACTIVE").map(toAssignmentItem),
      historyAssignments: updated.assignments.filter((a) => a.status !== "ACTIVE").map(toAssignmentItem),
    };
  },

  async replaceStaff(
    bookingId: string,
    input: AdminReplaceStaffInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminBookingAssignmentsData> {
    const updated = await assignmentRepository.replaceBookingAssignment({
      bookingId,
      assignmentId: input.assignmentId,
      replacementStaffId: input.replacementStaffId,
      reason: input.reason,
      adminId: admin.adminId,
    });

    log.info("admin booking staff replaced", {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      assignmentId: input.assignmentId,
      replacementStaffId: input.replacementStaffId,
      adminId: admin.adminId,
    });

    return {
      bookingId: updated.id,
      referenceNumber: updated.referenceNumber,
      status: updated.status,
      staffCount: updated.staffCount,
      activeAssignments: updated.assignments.filter((a) => a.status === "ACTIVE").map(toAssignmentItem),
      historyAssignments: updated.assignments.filter((a) => a.status !== "ACTIVE").map(toAssignmentItem),
    };
  },
};
