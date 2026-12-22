import type { AdminIdentity } from "@/server/auth/admin-guard";
import { referenceNo } from "@/lib/api/types";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type { AdminStaffItem, AdminStaffListData } from "@/types/booking-api";
import type { AdminStaffCreateInput, AdminStaffPatchInput } from "./staff.admin.schema";
import { resolveStaffPhotoUrls, staffRepository, type UploadedPhotoInput } from "./staff.repository";

type RepoStaffRow = Awaited<ReturnType<typeof staffRepository.listForAdmin>>["items"][number];

function toAdminStaffItem(row: RepoStaffRow): AdminStaffItem {
  const { photoUrl, secondaryPhotoUrl } = resolveStaffPhotoUrls(row.photoUrl, row.photos);
  return {
    id: row.id,
    applicationId: row.applicationId,
    applicationRef: row.application ? referenceNo(row.application.applicationNo) : null,
    code: row.code,
    displayName: row.displayName,
    photoUrl,
    secondaryPhotoUrl,
    serviceCategory: row.serviceCategory,
    gender: row.gender,
    heightCm: row.heightCm,
    weightKg: row.weightKg,
    experienceYears: row.experienceYears,
    specialization: row.specialization,
    languages: row.languages,
    location: row.location,
    description: row.description,
    consultancyPriceInr: row.consultancyPriceInr,
    isAvailableForConsultancy: row.isAvailableForConsultancy,
    isActive: row.isActive,
    internalSalaryInr: row.internalSalaryInr,
    commissionPercentOverride:
      row.commissionPercentOverride !== null ? Number(row.commissionPercentOverride) : null,
    services: row.services.map((link) => link.service),
    bookingCount: row._count.bookingSelections,
    recentBookingReferences: row.bookingSelections.map((sel) => sel.booking.referenceNumber),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const staffAdminService = {
  async listStaff(log: Logger): Promise<AdminStaffListData> {
    const { items, services } = await staffRepository.listForAdmin();
    const mapped = items.map(toAdminStaffItem);

    log.info("admin staff listed", { total: mapped.length });

    return {
      items: mapped,
      services,
      counts: {
        total: mapped.length,
        active: mapped.filter((s) => s.isActive).length,
        consultancyAvailable: mapped.filter((s) => s.isActive && s.isAvailableForConsultancy).length,
      },
    };
  },

  async createStaff(
    input: AdminStaffCreateInput,
    admin: AdminIdentity,
    log: Logger,
    photos?: { primary?: UploadedPhotoInput; secondary?: UploadedPhotoInput | null },
  ): Promise<AdminStaffItem> {
    const created = await staffRepository.createForAdmin(input, photos);
    log.info("admin staff created", {
      staffId: created.id,
      code: created.code,
      adminId: admin.adminId,
      hasPrimaryPhoto: Boolean(photos?.primary),
      hasSecondaryPhoto: Boolean(photos?.secondary),
    });
    return toAdminStaffItem(created);
  },

  async updateStaff(
    id: string,
    input: AdminStaffPatchInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminStaffItem> {
    const updated =
      "displayName" in input
        ? await staffRepository.updateForAdmin(id, input)
        : await staffRepository.setActiveForAdmin(id, input.isActive);

    if (!updated) throw notFound("Staff profile not found.");

    log.info("admin staff updated", {
      staffId: updated.id,
      isActive: updated.isActive,
      adminId: admin.adminId,
    });
    return toAdminStaffItem(updated);
  },

  async uploadStaffPhoto(
    id: string,
    photo: UploadedPhotoInput,
    admin: AdminIdentity,
    log: Logger,
    slot: 1 | 2 = 1,
  ): Promise<AdminStaffItem> {
    const updated = await staffRepository.savePhotoForAdmin(id, photo, slot);
    if (!updated) throw notFound("Staff profile not found.");

    log.info("admin staff photo updated", {
      staffId: updated.id,
      slot,
      sizeBytes: photo.sizeBytes,
      adminId: admin.adminId,
    });
    return toAdminStaffItem(updated);
  },

  async deleteSecondaryPhoto(
    id: string,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminStaffItem> {
    const updated = await staffRepository.deleteSecondaryPhotoForAdmin(id);
    if (!updated) throw notFound("Staff profile not found.");

    log.info("admin staff secondary photo deleted", {
      staffId: updated.id,
      adminId: admin.adminId,
    });
    return toAdminStaffItem(updated);
  },
};
