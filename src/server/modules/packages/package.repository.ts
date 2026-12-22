import { prisma } from "@/server/db/prisma";
import { validationError } from "@/server/lib/errors";
import type { AdminPackageCreateInput } from "./package.admin.schema";

const ADMIN_PACKAGE_SELECT = {
  id: true,
  code: true,
  name: true,
  description: true,
  priceInr: true,
  includedStaffCount: true,
  durationLabel: true,
  conditions: true,
  isActive: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  includedServices: {
    select: {
      service: { select: { id: true, slug: true, name: true } },
    },
  },
  includedStaff: {
    select: {
      staffProfile: {
        select: {
          id: true,
          code: true,
          displayName: true,
          serviceCategory: true,
          isActive: true,
        },
      },
    },
  },
  _count: { select: { bookingSelections: true } },
} as const;

export const packageRepository = {
  async listForAdmin() {
    const [items, services, staffOptions] = await prisma.$transaction([
      prisma.servicePackage.findMany({
        select: ADMIN_PACKAGE_SELECT,
        orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, slug: true, name: true, icon: true, description: true },
      }),
      prisma.staffProfile.findMany({
        where: { isActive: true },
        orderBy: { displayName: "asc" },
        select: {
          id: true,
          code: true,
          displayName: true,
          serviceCategory: true,
          isActive: true,
          services: {
            where: { service: { isActive: true } },
            select: { serviceId: true },
          },
        },
      }),
    ]);

    return { items, services, staffOptions };
  },

  async findByIdForAdmin(id: string) {
    return prisma.servicePackage.findUnique({
      where: { id },
      select: ADMIN_PACKAGE_SELECT,
    });
  },

  async createForAdmin(input: AdminPackageCreateInput) {
    return prisma.$transaction(async (tx) => {
      const uniqueServiceIds = [...new Set(input.serviceIds)];
      const activeServices = await tx.service.findMany({
        where: { id: { in: uniqueServiceIds }, isActive: true },
        select: { id: true },
      });
      if (activeServices.length !== uniqueServiceIds.length) {
        throw validationError({
          serviceIds: "One or more selected services are invalid or inactive.",
        });
      }

      const uniqueStaffIds = [...new Set(input.staffIds)];
      if (uniqueStaffIds.length !== input.staffIds.length) {
        throw validationError({ staffIds: "Duplicate staff selections are not allowed." });
      }
      let activeStaffCount = 0;
      if (uniqueStaffIds.length > 0) {
        const activeStaff = await tx.staffProfile.findMany({
          where: { id: { in: uniqueStaffIds }, isActive: true },
          select: { id: true },
        });
        if (activeStaff.length !== uniqueStaffIds.length) {
          throw validationError({
            staffIds: "One or more selected staff profiles are invalid or inactive.",
          });
        }
        activeStaffCount = activeStaff.length;
      }
      if (input.isActive && activeStaffCount !== input.includedStaffCount) {
        throw validationError({
          staffIds: `Select exactly ${input.includedStaffCount} active bouncer(s) before publishing this package.`,
        });
      }

      const existingCode = await tx.servicePackage.findUnique({
        where: { code: input.code },
        select: { id: true },
      });
      if (existingCode) {
        throw validationError({ code: "A package with this code already exists." });
      }

      return tx.servicePackage.create({
        data: {
          code: input.code,
          name: input.name,
          description: input.description,
          priceInr: input.priceInr,
          includedStaffCount: input.includedStaffCount,
          durationLabel: input.durationLabel,
          conditions: input.conditions ?? null,
          isActive: input.isActive,
          sortOrder: input.sortOrder,
          includedServices: {
            create: uniqueServiceIds.map((serviceId) => ({ serviceId })),
          },
          ...(uniqueStaffIds.length > 0
            ? {
                includedStaff: {
                  create: uniqueStaffIds.map((staffProfileId) => ({ staffProfileId })),
                },
              }
            : {}),
        },
        select: ADMIN_PACKAGE_SELECT,
      });
    });
  },

  async updateForAdmin(id: string, input: AdminPackageCreateInput) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.servicePackage.findUnique({
        where: { id },
        select: { id: true, code: true },
      });
      if (!current) return null;

      const uniqueServiceIds = [...new Set(input.serviceIds)];
      const activeServices = await tx.service.findMany({
        where: { id: { in: uniqueServiceIds }, isActive: true },
        select: { id: true },
      });
      if (activeServices.length !== uniqueServiceIds.length) {
        throw validationError({
          serviceIds: "One or more selected services are invalid or inactive.",
        });
      }

      const uniqueStaffIds = [...new Set(input.staffIds)];
      if (uniqueStaffIds.length !== input.staffIds.length) {
        throw validationError({ staffIds: "Duplicate staff selections are not allowed." });
      }
      let activeStaffCount = 0;
      if (uniqueStaffIds.length > 0) {
        const activeStaff = await tx.staffProfile.findMany({
          where: { id: { in: uniqueStaffIds }, isActive: true },
          select: { id: true },
        });
        if (activeStaff.length !== uniqueStaffIds.length) {
          throw validationError({
            staffIds: "One or more selected staff profiles are invalid or inactive.",
          });
        }
        activeStaffCount = activeStaff.length;
      }
      if (input.isActive && activeStaffCount !== input.includedStaffCount) {
        throw validationError({
          staffIds: `Select exactly ${input.includedStaffCount} active bouncer(s) before publishing this package.`,
        });
      }

      if (input.code !== current.code) {
        const collision = await tx.servicePackage.findUnique({
          where: { code: input.code },
          select: { id: true },
        });
        if (collision && collision.id !== id) {
          throw validationError({ code: "A package with this code already exists." });
        }
      }

      return tx.servicePackage.update({
        where: { id },
        data: {
          code: input.code,
          name: input.name,
          description: input.description,
          priceInr: input.priceInr,
          includedStaffCount: input.includedStaffCount,
          durationLabel: input.durationLabel,
          conditions: input.conditions ?? null,
          isActive: input.isActive,
          sortOrder: input.sortOrder,
          includedServices: {
            deleteMany: {},
            create: uniqueServiceIds.map((serviceId) => ({ serviceId })),
          },
          includedStaff: {
            deleteMany: {},
            ...(uniqueStaffIds.length > 0
              ? { create: uniqueStaffIds.map((staffProfileId) => ({ staffProfileId })) }
              : {}),
          },
        },
        select: ADMIN_PACKAGE_SELECT,
      });
    });
  },

  async setActiveForAdmin(id: string, isActive: boolean) {
    const existing = await prisma.servicePackage.findUnique({
      where: { id },
      select: {
        id: true,
        includedStaffCount: true,
        includedStaff: {
          select: {
            staffProfile: {
              select: { id: true, isActive: true },
            },
          },
        },
      },
    });
    if (!existing) return null;

    if (isActive) {
      const activeStaffCount = existing.includedStaff.filter((link) => link.staffProfile.isActive).length;
      if (activeStaffCount !== existing.includedStaffCount) {
        throw validationError({
          staffIds: `Select exactly ${existing.includedStaffCount} active bouncer(s) before activating this package (currently ${activeStaffCount}).`,
        });
      }
    }

    return prisma.servicePackage.update({
      where: { id },
      data: { isActive },
      select: ADMIN_PACKAGE_SELECT,
    });
  },
};
