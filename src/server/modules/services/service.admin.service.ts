import type { AdminIdentity } from "@/server/auth/admin-guard";
import { notFound } from "@/server/lib/errors";
import type { Logger } from "@/server/lib/logger";
import type { AdminServiceItem, AdminServiceListData } from "@/types/booking-api";
import type { AdminServiceCreateInput, AdminServicePatchInput } from "./service.admin.schema";
import { serviceRepository } from "./service.repository";

type RepoServiceRow = Awaited<ReturnType<typeof serviceRepository.listForAdmin>>[number];

function toAdminServiceItem(row: RepoServiceRow): AdminServiceItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    icon: row.icon,
    description: row.description,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    staffCount: row._count.staffLinks,
    packageCount: row._count.packageLinks,
    bookingCount: row._count.bookingServices,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const serviceAdminService = {
  async listServices(log: Logger): Promise<AdminServiceListData> {
    const rows = await serviceRepository.listForAdmin();
    const items = rows.map(toAdminServiceItem);
    const active = items.filter((s) => s.isActive).length;

    log.info("admin services listed", { total: items.length, active });

    return {
      items,
      counts: {
        total: items.length,
        active,
        inactive: items.length - active,
      },
    };
  },

  async createService(
    input: AdminServiceCreateInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminServiceItem> {
    const created = await serviceRepository.createForAdmin(input);
    log.info("admin service created", {
      serviceId: created.id,
      slug: created.slug,
      adminId: admin.adminId,
    });
    return toAdminServiceItem(created);
  },

  async updateService(
    id: string,
    input: AdminServicePatchInput,
    admin: AdminIdentity,
    log: Logger,
  ): Promise<AdminServiceItem> {
    const updated =
      "name" in input
        ? await serviceRepository.updateForAdmin(id, input)
        : await serviceRepository.setActiveForAdmin(id, input.isActive);

    if (!updated) throw notFound("Service not found.");

    log.info("admin service updated", {
      serviceId: updated.id,
      isActive: updated.isActive,
      adminId: admin.adminId,
    });
    return toAdminServiceItem(updated);
  },
};
