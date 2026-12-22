import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { validationError } from "@/server/lib/errors";
import type { AdminServiceCreateInput, AdminServiceUpdateInput } from "./service.admin.schema";

const ADMIN_SERVICE_SELECT = {
  id: true,
  slug: true,
  name: true,
  icon: true,
  description: true,
  isActive: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      staffLinks: true,
      packageLinks: true,
      bookingServices: true,
    },
  },
} as const;

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export const serviceRepository = {
  async listForAdmin() {
    return prisma.service.findMany({
      select: ADMIN_SERVICE_SELECT,
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    });
  },

  async createForAdmin(input: AdminServiceCreateInput) {
    try {
      return await prisma.$transaction(async (tx) => {
        const existingSlug = await tx.service.findUnique({
          where: { slug: input.slug },
          select: { id: true },
        });
        if (existingSlug) {
          throw validationError({ slug: "A service with this slug already exists." });
        }

        return tx.service.create({
          data: {
            slug: input.slug,
            name: input.name,
            icon: input.icon,
            description: input.description,
            sortOrder: input.sortOrder,
            isActive: input.isActive,
          },
          select: ADMIN_SERVICE_SELECT,
        });
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw validationError({ slug: "A service with this slug already exists." });
      }
      throw error;
    }
  },

  async updateForAdmin(id: string, input: AdminServiceUpdateInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.service.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.service.update({
        where: { id },
        data: {
          name: input.name,
          icon: input.icon,
          description: input.description,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        },
        select: ADMIN_SERVICE_SELECT,
      });
    });
  },

  async setActiveForAdmin(id: string, isActive: boolean) {
    const existing = await prisma.service.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) return null;

    return prisma.service.update({
      where: { id },
      data: { isActive },
      select: ADMIN_SERVICE_SELECT,
    });
  },
};
