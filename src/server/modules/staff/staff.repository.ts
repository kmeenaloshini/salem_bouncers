import crypto from "node:crypto";
import { prisma } from "@/server/db/prisma";
import { validationError } from "@/server/lib/errors";
import type { AdminStaffCreateInput } from "./staff.admin.schema";

const ADMIN_STAFF_SELECT = {
  id: true,
  applicationId: true,
  application: { select: { applicationNo: true } },
  code: true,
  displayName: true,
  photoUrl: true,
  serviceCategory: true,
  gender: true,
  heightCm: true,
  weightKg: true,
  experienceYears: true,
  specialization: true,
  languages: true,
  location: true,
  description: true,
  consultancyPriceInr: true,
  isAvailableForConsultancy: true,
  isActive: true,
  internalSalaryInr: true,
  commissionPercentOverride: true,
  createdAt: true,
  updatedAt: true,
  photos: {
    select: { id: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
  services: {
    select: {
      service: { select: { id: true, slug: true, name: true } },
    },
  },
  bookingSelections: {
    take: 5,
    orderBy: { booking: { submittedAt: "desc" as const } },
    select: {
      booking: { select: { referenceNumber: true } },
    },
  },
  _count: { select: { bookingSelections: true } },
} as const;

export type UploadedPhotoInput = { mimeType: string; data: Buffer; sizeBytes: number };

const STAFF_PHOTO_URL_RE = /^\/api\/v1\/staff-photos\/([0-9a-f-]{36})(?:\?.*)?$/i;

export function extractStaffPhotoId(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  const match = STAFF_PHOTO_URL_RE.exec(photoUrl);
  return match ? match[1] : null;
}

export function resolveStaffPhotoUrls(
  photoUrl: string | null,
  photos: readonly { id: string }[] = [],
): { photoUrl: string | null; secondaryPhotoUrl: string | null } {
  const primaryId = extractStaffPhotoId(photoUrl) ?? (photoUrl === null ? (photos[0]?.id ?? null) : null);
  const resolvedPrimary = photoUrl ?? (primaryId ? `/api/v1/staff-photos/${primaryId}` : null);
  const secondary = photos.find((p) => p.id !== primaryId) ?? null;
  return {
    photoUrl: resolvedPrimary,
    secondaryPhotoUrl: secondary ? `/api/v1/staff-photos/${secondary.id}` : null,
  };
}

export function generateStaffCode(displayName: string): string {
  const slug = displayName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 12);
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SB-${slug || "STF"}-${suffix}`;
}

export const staffRepository = {
  async listForAdmin() {
    const [items, services] = await prisma.$transaction([
      prisma.staffProfile.findMany({
        select: ADMIN_STAFF_SELECT,
        orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
      }),
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, slug: true, name: true, icon: true, description: true },
      }),
    ]);

    return { items, services };
  },

  async createForAdmin(
    input: AdminStaffCreateInput,
    photos?: { primary?: UploadedPhotoInput; secondary?: UploadedPhotoInput | null },
  ) {
    return prisma.$transaction(async (tx) => {
      const uniqueServiceIds = [...new Set(input.serviceIds)];
      if (uniqueServiceIds.length > 0) {
        const activeServices = await tx.service.findMany({
          where: { id: { in: uniqueServiceIds }, isActive: true },
          select: { id: true },
        });
        if (activeServices.length !== uniqueServiceIds.length) {
          throw validationError({
            serviceIds: "One or more selected services are invalid or inactive.",
          });
        }
      }

      const code = input.code?.trim() || generateStaffCode(input.displayName);
      const existingCode = await tx.staffProfile.findUnique({
        where: { code },
        select: { id: true },
      });
      if (existingCode) {
        throw validationError({ code: "A staff profile with this code already exists." });
      }

      const created = await tx.staffProfile.create({
        data: {
          code,
          displayName: input.displayName,
          serviceCategory: input.serviceCategory,
          gender: input.gender,
          heightCm: input.heightCm,
          weightKg: input.weightKg,
          experienceYears: input.experienceYears,
          specialization: input.specialization,
          languages: input.languages,
          location: input.location,
          description: input.description ?? null,
          consultancyPriceInr: input.consultancyPriceInr ?? null,
          isAvailableForConsultancy: input.isAvailableForConsultancy,
          isActive: input.isActive,
          internalSalaryInr: input.internalSalaryInr ?? null,
          commissionPercentOverride: input.commissionPercentOverride ?? null,
          ...(uniqueServiceIds.length > 0
            ? {
                services: {
                  create: uniqueServiceIds.map((serviceId) => ({ serviceId })),
                },
              }
            : {}),
        },
        select: ADMIN_STAFF_SELECT,
      });

      if (!photos?.primary) {
        return created;
      }

      const primaryPhoto = await tx.staffPhoto.create({
        data: {
          staffProfileId: created.id,
          mimeType: photos.primary.mimeType,
          data: photos.primary.data,
          sizeBytes: photos.primary.sizeBytes,
        },
        select: { id: true },
      });

      if (photos.secondary) {
        await tx.staffPhoto.create({
          data: {
            staffProfileId: created.id,
            mimeType: photos.secondary.mimeType,
            data: photos.secondary.data,
            sizeBytes: photos.secondary.sizeBytes,
          },
          select: { id: true },
        });
      }

      return tx.staffProfile.update({
        where: { id: created.id },
        data: { photoUrl: `/api/v1/staff-photos/${primaryPhoto.id}` },
        select: ADMIN_STAFF_SELECT,
      });
    });
  },

  async updateForAdmin(id: string, input: AdminStaffCreateInput) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.staffProfile.findUnique({
        where: { id },
        select: { id: true, code: true },
      });
      if (!current) return null;

      const uniqueServiceIds = [...new Set(input.serviceIds)];
      if (uniqueServiceIds.length > 0) {
        const activeServices = await tx.service.findMany({
          where: { id: { in: uniqueServiceIds }, isActive: true },
          select: { id: true },
        });
        if (activeServices.length !== uniqueServiceIds.length) {
          throw validationError({
            serviceIds: "One or more selected services are invalid or inactive.",
          });
        }
      }

      const nextCode = input.code?.trim() || current.code;
      if (nextCode !== current.code) {
        const collision = await tx.staffProfile.findUnique({
          where: { code: nextCode },
          select: { id: true },
        });
        if (collision && collision.id !== id) {
          throw validationError({ code: "A staff profile with this code already exists." });
        }
      }

      return tx.staffProfile.update({
        where: { id },
        data: {
          code: nextCode,
          displayName: input.displayName,
          serviceCategory: input.serviceCategory,
          gender: input.gender,
          heightCm: input.heightCm,
          weightKg: input.weightKg,
          experienceYears: input.experienceYears,
          specialization: input.specialization,
          languages: input.languages,
          location: input.location,
          description: input.description ?? null,
          consultancyPriceInr: input.consultancyPriceInr ?? null,
          isAvailableForConsultancy: input.isAvailableForConsultancy,
          isActive: input.isActive,
          internalSalaryInr: input.internalSalaryInr ?? null,
          commissionPercentOverride: input.commissionPercentOverride ?? null,
          services: {
            deleteMany: {},
            ...(uniqueServiceIds.length > 0
              ? { create: uniqueServiceIds.map((serviceId) => ({ serviceId })) }
              : {}),
          },
        },
        select: ADMIN_STAFF_SELECT,
      });
    });
  },

  async setActiveForAdmin(id: string, isActive: boolean) {
    const existing = await prisma.staffProfile.findUnique({
      where: { id },
      select: {
        id: true,
        weightKg: true,
        specialization: true,
        languages: true,
        location: true,
      },
    });
    if (!existing) return null;

    if (
      isActive &&
      (existing.weightKg === null ||
        !existing.specialization?.trim() ||
        !existing.languages?.trim() ||
        !existing.location?.trim())
    ) {
      throw validationError({
        isActive: "Complete weight, specialization, languages, and location before activating this staff profile.",
      });
    }

    return prisma.staffProfile.update({
      where: { id },
      data: { isActive },
      select: ADMIN_STAFF_SELECT,
    });
  },

  async savePhotoForAdmin(
    staffId: string,
    photo: UploadedPhotoInput,
    slot: 1 | 2 = 1,
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.staffProfile.findUnique({
        where: { id: staffId },
        select: {
          id: true,
          photoUrl: true,
          photos: { select: { id: true }, orderBy: { createdAt: "asc" } },
        },
      });
      if (!existing) return null;

      const primaryId =
        extractStaffPhotoId(existing.photoUrl) ??
        (existing.photoUrl === null ? (existing.photos[0]?.id ?? null) : null);

      if (slot === 2) {
        // Replace only slot 2; preserve primary photoUrl and slot 1 row.
        const secondaryIds = existing.photos
          .filter((p) => p.id !== primaryId)
          .map((p) => p.id);
        if (secondaryIds.length > 0) {
          await tx.staffPhoto.deleteMany({ where: { id: { in: secondaryIds } } });
        }

        await tx.staffPhoto.create({
          data: {
            staffProfileId: staffId,
            mimeType: photo.mimeType,
            data: photo.data,
            sizeBytes: photo.sizeBytes,
          },
          select: { id: true },
        });

        return tx.staffProfile.findUnique({
          where: { id: staffId },
          select: ADMIN_STAFF_SELECT,
        });
      }

      // Replace only slot 1; preserve slot 2 row if present.
      if (primaryId) {
        await tx.staffPhoto.deleteMany({ where: { id: primaryId, staffProfileId: staffId } });
      }
      const createdPhoto = await tx.staffPhoto.create({
        data: {
          staffProfileId: staffId,
          mimeType: photo.mimeType,
          data: photo.data,
          sizeBytes: photo.sizeBytes,
        },
        select: { id: true },
      });

      const photoUrl = `/api/v1/staff-photos/${createdPhoto.id}`;
      return tx.staffProfile.update({
        where: { id: staffId },
        data: { photoUrl },
        select: ADMIN_STAFF_SELECT,
      });
    });
  },

  async deleteSecondaryPhotoForAdmin(staffId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.staffProfile.findUnique({
        where: { id: staffId },
        select: {
          id: true,
          photoUrl: true,
          photos: { select: { id: true }, orderBy: { createdAt: "asc" } },
        },
      });
      if (!existing) return null;

      const primaryId =
        extractStaffPhotoId(existing.photoUrl) ??
        (existing.photoUrl === null ? (existing.photos[0]?.id ?? null) : null);
      const secondaryIds = existing.photos
        .filter((p) => p.id !== primaryId)
        .map((p) => p.id);

      if (secondaryIds.length > 0) {
        await tx.staffPhoto.deleteMany({ where: { id: { in: secondaryIds } } });
      }

      return tx.staffProfile.findUnique({
        where: { id: staffId },
        select: ADMIN_STAFF_SELECT,
      });
    });
  },

  async getPhotoById(photoId: string) {
    return prisma.staffPhoto.findUnique({
      where: { id: photoId },
      select: { mimeType: true, data: true },
    });
  },
};
