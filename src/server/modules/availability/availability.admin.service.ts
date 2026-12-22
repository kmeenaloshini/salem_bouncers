import type { AdminIdentity } from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type { AdminAvailabilityListData, AdminStaffUnavailabilityItem } from "@/types/booking-api";
import type {
  AdminAvailabilityCreateInput,
  AdminAvailabilityListQuery,
  AdminAvailabilityPatchInput,
} from "./availability.admin.schema";
import { availabilityRepository } from "./availability.repository";

type RepoRow = Awaited<ReturnType<typeof availabilityRepository.listForAdmin>>["items"][number];

function toItem(row: RepoRow): AdminStaffUnavailabilityItem {
  return {
    id: row.id,
    staffProfileId: row.staffProfileId,
    staffName: row.staffProfile.displayName,
    staffCode: row.staffProfile.code,
    staffIsActive: row.staffProfile.isActive,
    date: row.date.toISOString().slice(0, 10),
    endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
    isFullDay: row.isFullDay,
    startTime: row.startTime,
    endTime: row.endTime,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    reason: row.reason,
    isActive: row.isActive,
    createdBy: row.createdBy,
    cancelledBy: row.cancelledBy,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const availabilityAdminService = {
  async listAvailability(
    query: AdminAvailabilityListQuery,
    log: Logger,
  ): Promise<AdminAvailabilityListData> {
    const { items, staffOptions } = await availabilityRepository.listForAdmin(query);
    log.info("admin availability listed", { count: items.length });
    return {
      items: items.map(toItem),
      staffOptions,
    };
  },

  async createAvailability(
    input: AdminAvailabilityCreateInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminStaffUnavailabilityItem> {
    const created = await availabilityRepository.createForAdmin(input, admin.adminId);
    log.info("admin availability created", {
      availabilityId: created.id,
      staffProfileId: created.staffProfileId,
      isFullDay: created.isFullDay,
      adminId: admin.adminId,
    });
    return toItem(created);
  },

  async updateAvailability(
    id: string,
    input: AdminAvailabilityPatchInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminStaffUnavailabilityItem> {
    const updated =
      "staffProfileId" in input
        ? await availabilityRepository.updateForAdmin(id, input)
        : await availabilityRepository.setActiveForAdmin(id, input.isActive, admin.adminId);

    if (!updated) throw notFound("Availability record not found.");

    log.info("admin availability updated", {
      availabilityId: updated.id,
      isActive: updated.isActive,
      adminId: admin.adminId,
    });
    return toItem(updated);
  },

  async cancelAvailability(
    id: string,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminStaffUnavailabilityItem> {
    const cancelled = await availabilityRepository.setActiveForAdmin(id, false, admin.adminId);
    if (!cancelled) throw notFound("Availability record not found.");

    log.info("admin availability cancelled", {
      availabilityId: cancelled.id,
      adminId: admin.adminId,
    });
    return toItem(cancelled);
  },
};
