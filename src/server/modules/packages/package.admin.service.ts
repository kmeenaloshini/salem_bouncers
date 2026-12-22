import type { AdminIdentity } from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import { getPackagePhotoUrl } from "@/server/storage/packagePhotoStorage";
import type { AdminPackageItem, AdminPackageListData } from "@/types/booking-api";
import type { AdminPackageCreateInput, AdminPackagePatchInput } from "./package.admin.schema";
import { packageRepository } from "./package.repository";

type RepoPackageRow = Awaited<ReturnType<typeof packageRepository.listForAdmin>>["items"][number];

async function toAdminPackageItem(row: RepoPackageRow): Promise<AdminPackageItem> {
  const imageUrl = await getPackagePhotoUrl(row.id);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    imageUrl,
    description: row.description,
    priceInr: row.priceInr,
    includedStaffCount: row.includedStaffCount,
    durationLabel: row.durationLabel,
    conditions: row.conditions,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    includedServices: row.includedServices.map((link) => link.service),
    includedStaff: row.includedStaff.map((link) => link.staffProfile),
    bookingCount: row._count.bookingSelections,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const packageAdminService = {
  async listPackages(log: Logger): Promise<AdminPackageListData> {
    const { items, services, staffOptions } = await packageRepository.listForAdmin();
    const mapped = await Promise.all(items.map(toAdminPackageItem));

    log.info("admin packages listed", { total: mapped.length });

    return {
      items: mapped,
      services,
      staffOptions: staffOptions.map((st) => ({
        id: st.id,
        code: st.code,
        displayName: st.displayName,
        serviceCategory: st.serviceCategory,
        isActive: st.isActive,
        serviceIds: st.services.map((s) => s.serviceId),
      })),
      counts: {
        total: mapped.length,
        active: mapped.filter((p) => p.isActive).length,
      },
    };
  },

  async getPackageById(id: string): Promise<AdminPackageItem | null> {
    const row = await packageRepository.findByIdForAdmin(id);
    return row ? toAdminPackageItem(row) : null;
  },

  async createPackage(
    input: AdminPackageCreateInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminPackageItem> {
    const created = await packageRepository.createForAdmin(input);
    log.info("admin package created", {
      packageId: created.id,
      code: created.code,
      adminId: admin.adminId,
    });
    return toAdminPackageItem(created);
  },

  async updatePackage(
    id: string,
    input: AdminPackagePatchInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminPackageItem> {
    const updated =
      "name" in input
        ? await packageRepository.updateForAdmin(id, input)
        : await packageRepository.setActiveForAdmin(id, input.isActive);

    if (!updated) throw notFound("Package not found.");

    log.info("admin package updated", {
      packageId: updated.id,
      isActive: updated.isActive,
      adminId: admin.adminId,
    });
    return toAdminPackageItem(updated);
  },
};
