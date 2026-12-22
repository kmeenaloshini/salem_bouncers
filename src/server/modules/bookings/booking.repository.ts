import { Prisma } from "@prisma/client";
import { resolveStaffPhotoUrls } from "@/server/modules/staff/staff.repository";
import { getPackagePhotoUrl } from "@/server/storage/packagePhotoStorage";
import type { BookingModelValue, BookingStatusValue } from "@/lib/booking-constants";
import {
  BOOKING_BUFFER_MS,
  IST_TIMEZONE,
  InvalidBookingIntervalError,
  addCalendarDays,
  formatIstDateTime,
  intervalsOverlapWithBuffer,
  parseBookingEventInterval,
  type ParsedBookingInterval,
} from "@/lib/booking-interval";
import { prisma } from "@/server/db/prisma";
import { validationError } from "@/server/lib/errors";
import type { AdminBookingQuotationSnapshot } from "@/types/booking-api";
import {
  isValidBookingStatusTransition,
  type AdminBookingListQuery,
  type AdminBookingQuotationInput,
} from "./booking.admin.schema";
import { DuplicateBookingIdempotencyKeyError } from "./booking.errors";
import type { CatalogFilterQuery } from "./booking.schema";

export interface NewBookingRecord {
  bookingModel: BookingModelValue;
  fullName: string;
  countryIso: string;
  countryCallingCode: string;
  mobileNumber: string;
  normalizedPhone: string;
  email: string;
  eventType: string;
  eventDate: Date;
  endDate: Date | null;
  startTime: string;
  durationLabel: string;
  venue: string;
  staffCount: number;
  serviceSlugs: string[];
  selectedStaffIds: string[];
  selectedPackages: { packageId: string; quantity: number }[];
  notes: string | null;
  idempotencyKey: string;
  requestFingerprint: string;
  ipHash: string | null;
  userAgent: string | null;
}

export interface BookingReceipt {
  id: string;
  referenceNumber: string;
  bookingModel: BookingModelValue;
  status: BookingStatusValue;
  submittedAt: Date;
}

export interface ExistingBookingByKey extends BookingReceipt {
  requestFingerprint: string;
}

const RECEIPT_SELECT = {
  id: true,
  referenceNumber: true,
  bookingModel: true,
  status: true,
  submittedAt: true,
} as const;

const ADMIN_BOOKING_SUMMARY_SELECT = {
  id: true,
  referenceNumber: true,
  bookingModel: true,
  status: true,
  statusUpdatedAt: true,
  submittedAt: true,
  fullName: true,
  normalizedPhone: true,
  email: true,
  eventType: true,
  eventDate: true,
  endDate: true,
  venue: true,
  staffCount: true,
  quotedAmountInr: true,
  notificationStatus: true,
  notificationAttempts: true,
} as const;

const ADMIN_BOOKING_DETAIL_SELECT = {
  ...ADMIN_BOOKING_SUMMARY_SELECT,
  countryIso: true,
  countryCallingCode: true,
  mobileNumber: true,
  startTime: true,
  durationLabel: true,
  notes: true,
  quotationNotes: true,
  quotationSnapshot: true,
  notificationLastAttemptAt: true,
  notificationNextAttemptAt: true,
  notificationSentAt: true,
  notificationLastError: true,
  services: { select: { id: true, serviceNameSnapshot: true } },
  staffSelections: {
    select: { id: true, staffNameSnapshot: true, consultancyPriceSnapshot: true },
  },
  packageSelections: {
    select: {
      id: true,
      packageNameSnapshot: true,
      quantity: true,
      unitPriceInrSnapshot: true,
      package: {
        select: {
          includedStaff: {
            where: { staffProfile: { isActive: true } },
            select: {
              staffProfile: {
                select: {
                  id: true,
                  code: true,
                  displayName: true,
                  serviceCategory: true,
                },
              },
            },
          },
        },
      },
    },
  },
  statusHistory: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      note: true,
      changedBy: true,
      createdAt: true,
    },
  },
} as const;

export function formatBookingReferenceNumber(sequenceValue: string): string {
  return `SB-BKG-${sequenceValue.padStart(6, "0")}`;
}

function isIdempotencyKeyViolation(error: unknown): boolean {
  if (!(error instanceof Error) || error.name !== "PrismaClientKnownRequestError") return false;
  const { code, meta } = error as Error & { code?: string; meta?: { target?: unknown } };
  return code === "P2002" && JSON.stringify(meta?.target ?? "").includes("idempotencyKey");
}

function isPgAssignmentConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: string }).code;
  const msg = error.message || "";
  return code === "23P01" || code === "23505" || msg.includes("23P01") || msg.includes("BookingAssignment_no_overlap_excl");
}

function parseIntervalOrThrow(booking: {
  eventDate: Date;
  endDate: Date | null;
  startTime: string;
  durationLabel: string;
}): ParsedBookingInterval {
  try {
    return parseBookingEventInterval(booking);
  } catch (err) {
    if (err instanceof InvalidBookingIntervalError) {
      throw validationError({ durationLabel: err.message });
    }
    throw err;
  }
}

export const RESERVING_BOOKING_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "STAFF_ASSIGNED",
] as const;

export async function findUnavailableStaffIdsForInterval(
  db: Pick<
    Prisma.TransactionClient,
    "staffUnavailability" | "bookingAssignment" | "bookingStaffSelection"
  >,
  staffIds: string[],
  interval: ParsedBookingInterval,
  excludeBookingId?: string,
): Promise<Map<string, string>> {
  const conflicts = new Map<string, string>();
  if (staffIds.length === 0) return conflicts;

  const bufferedWindowStart = new Date(interval.startAt.getTime() - BOOKING_BUFFER_MS);
  const bufferedWindowEnd = new Date(interval.endAt.getTime() + BOOKING_BUFFER_MS);
  const toIstDateIso = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: IST_TIMEZONE }).format(date);
  const windowStartDate = new Date(`${addCalendarDays(toIstDateIso(bufferedWindowStart), -1)}T00:00:00.000Z`);
  const windowEndDate = new Date(`${addCalendarDays(toIstDateIso(bufferedWindowEnd), 1)}T00:00:00.000Z`);

  const [unavailabilities, activeAssignments, staffSelections] = await Promise.all([
    db.staffUnavailability.findMany({
      where: {
        staffProfileId: { in: staffIds },
        isActive: true,
        startAt: { lt: interval.endAt },
        endAt: { gt: interval.startAt },
      },
      select: { staffProfileId: true, startAt: true, endAt: true, reason: true },
    }),
    db.bookingAssignment.findMany({
      where: {
        staffProfileId: { in: staffIds },
        status: "ACTIVE",
        ...(excludeBookingId ? { bookingId: { not: excludeBookingId } } : {}),
        booking: { status: { in: ["CONFIRMED", "STAFF_ASSIGNED"] } },
        OR: [
          {
            eventStartAt: { lte: bufferedWindowEnd },
            eventEndAt: { gte: bufferedWindowStart },
          },
          { eventStartAt: null },
          { eventEndAt: null },
        ],
      },
      select: {
        staffProfileId: true,
        bookingId: true,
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
    }),
    db.bookingStaffSelection.findMany({
      where: {
        staffProfileId: { in: staffIds },
        ...(excludeBookingId ? { bookingId: { not: excludeBookingId } } : {}),
        booking: {
          status: { in: [...RESERVING_BOOKING_STATUSES] },
          eventDate: { lte: windowEndDate },
          OR: [
            { endDate: { gte: windowStartDate } },
            { endDate: null, eventDate: { gte: windowStartDate } },
          ],
        },
      },
      select: {
        staffProfileId: true,
        booking: {
          select: {
            id: true,
            referenceNumber: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
          },
        },
      },
    }),
  ]);

  for (const unavail of unavailabilities) {
    if (!conflicts.has(unavail.staffProfileId)) {
      conflicts.set(
        unavail.staffProfileId,
        `Unavailable (${formatIstDateTime(unavail.startAt)} – ${formatIstDateTime(unavail.endAt)})${unavail.reason ? `: ${unavail.reason}` : "."}`,
      );
    }
  }

  const seenBookingByStaff = new Set<string>();

  for (const other of activeAssignments) {
    if (conflicts.has(other.staffProfileId)) continue;
    seenBookingByStaff.add(`${other.staffProfileId}:${other.bookingId}`);
    const otherInterval =
      other.eventStartAt && other.eventEndAt
        ? { startAt: other.eventStartAt, endAt: other.eventEndAt }
        : parseBookingEventInterval(other.booking);
    if (
      intervalsOverlapWithBuffer(
        interval.startAt,
        interval.endAt,
        otherInterval.startAt,
        otherInterval.endAt,
      )
    ) {
      conflicts.set(
        other.staffProfileId,
        `Already assigned to ${other.booking.referenceNumber} (${formatIstDateTime(otherInterval.startAt)} – ${formatIstDateTime(otherInterval.endAt)}).`,
      );
    }
  }

  for (const sel of staffSelections) {
    if (conflicts.has(sel.staffProfileId)) continue;
    const dedupeKey = `${sel.staffProfileId}:${sel.booking.id}`;
    if (seenBookingByStaff.has(dedupeKey)) continue;
    seenBookingByStaff.add(dedupeKey);

    const otherInterval = parseBookingEventInterval(sel.booking);
    if (
      intervalsOverlapWithBuffer(
        interval.startAt,
        interval.endAt,
        otherInterval.startAt,
        otherInterval.endAt,
      )
    ) {
      conflicts.set(
        sel.staffProfileId,
        `Reserved for ${sel.booking.referenceNumber} (${formatIstDateTime(otherInterval.startAt)} – ${formatIstDateTime(otherInterval.endAt)}).`,
      );
    }
  }

  return conflicts;
}

export const bookingRepository = {
  async getCatalog(filters: CatalogFilterQuery = {}) {
    if (filters.servicesOnly) {
      const services = await prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, slug: true, name: true, icon: true, description: true },
      });
      return { services, staff: [], packages: [] };
    }

    const staffWhere: Prisma.StaffProfileWhereInput = {
      isActive: true,
      isAvailableForConsultancy: true,
    };
    if (filters.gender) staffWhere.gender = filters.gender;
    if (filters.service) staffWhere.serviceCategory = filters.service;
    if (filters.serviceSlugs && filters.serviceSlugs.length > 0) {
      staffWhere.services = {
        some: {
          service: { slug: { in: filters.serviceSlugs }, isActive: true },
        },
      };
    }
    if (filters.minHeight !== undefined || filters.maxHeight !== undefined) {
      staffWhere.heightCm = {
        ...(filters.minHeight !== undefined ? { gte: filters.minHeight } : {}),
        ...(filters.maxHeight !== undefined ? { lte: filters.maxHeight } : {}),
      };
    }
    if (filters.minWeight !== undefined || filters.maxWeight !== undefined) {
      staffWhere.weightKg = {
        ...(filters.minWeight !== undefined ? { gte: filters.minWeight } : {}),
        ...(filters.maxWeight !== undefined ? { lte: filters.maxWeight } : {}),
      };
    }

    const packageWhere: Prisma.ServicePackageWhereInput = { isActive: true };
    if (filters.serviceSlugs && filters.serviceSlugs.length > 0) {
      packageWhere.includedServices = {
        some: {
          service: { slug: { in: filters.serviceSlugs }, isActive: true },
        },
      };
    }

    let requestedInterval: ParsedBookingInterval | null = null;
    if (filters.eventDate && filters.startTime && filters.duration) {
      requestedInterval = parseIntervalOrThrow({
        eventDate: new Date(`${filters.eventDate}T00:00:00.000Z`),
        endDate: filters.endDate ? new Date(`${filters.endDate}T00:00:00.000Z`) : null,
        startTime: filters.startTime,
        durationLabel: filters.duration,
      });
    }

    const includeStaff = !filters.mode || filters.mode === "CONSULTANCY";
    const includePackages = !filters.mode || filters.mode === "PACKAGE";

    const [services, staff, packages] = await Promise.all([
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, slug: true, name: true, icon: true, description: true },
      }),
      includeStaff
        ? prisma.staffProfile.findMany({
            where: staffWhere,
            orderBy: [{ displayName: "asc" }],
            // Explicitly select public-safe fields ONLY (never internalSalaryInr or commissionPercentOverride).
            select: {
              id: true,
              code: true,
              displayName: true,
              photoUrl: true,
              photos: {
                select: { id: true },
                orderBy: { createdAt: "asc" as const },
              },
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
              services: {
                where: { service: { isActive: true } },
                select: {
                  service: { select: { slug: true, name: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      includePackages
        ? prisma.servicePackage.findMany({
            where: packageWhere,
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            select: {
              id: true,
              code: true,
              name: true,
              description: true,
              priceInr: true,
              includedStaffCount: true,
              durationLabel: true,
              conditions: true,
              includedServices: {
                select: {
                  service: { select: { slug: true, name: true } },
                },
              },
              includedStaff: {
                where: { staffProfile: { isActive: true } },
                select: {
                  staffProfile: {
                    select: { id: true, displayName: true, serviceCategory: true },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    let availableStaff = staff;
    if (includeStaff && requestedInterval && staff.length > 0) {
      const conflicts = await findUnavailableStaffIdsForInterval(
        prisma,
        staff.map((st) => st.id),
        requestedInterval,
      );
      availableStaff = staff.filter((st) => !conflicts.has(st.id));
    }

    const packageImageUrls = await Promise.all(packages.map((pkg) => getPackagePhotoUrl(pkg.id)));

    return {
      services,
      staff: availableStaff.map((st) => {
        const { photoUrl, secondaryPhotoUrl } = resolveStaffPhotoUrls(st.photoUrl, st.photos);
        return {
          id: st.id,
          code: st.code,
          displayName: st.displayName,
          photoUrl,
          secondaryPhotoUrl,
          serviceCategory: st.serviceCategory,
          gender: st.gender,
          heightCm: st.heightCm,
          weightKg: st.weightKg,
          experienceYears: st.experienceYears,
          specialization: st.specialization,
          languages: st.languages,
          location: st.location,
          description: st.description,
          consultancyPriceInr: st.consultancyPriceInr,
          services: st.services.map((link) => link.service),
        };
      }),
      packages: packages.map((pkg, idx) => ({
        id: pkg.id,
        code: pkg.code,
        name: pkg.name,
        imageUrl: packageImageUrls[idx] ?? null,
        description: pkg.description,
        priceInr: pkg.priceInr,
        includedStaffCount: pkg.includedStaffCount,
        durationLabel: pkg.durationLabel,
        conditions: pkg.conditions,
        includedServices: pkg.includedServices.map((link) => link.service),
        includedStaff: pkg.includedStaff.map((link) => link.staffProfile),
      })),
    };
  },

  async findByIdempotencyKey(idempotencyKey: string): Promise<ExistingBookingByKey | null> {
    return prisma.booking.findUnique({
      where: { idempotencyKey },
      select: { ...RECEIPT_SELECT, requestFingerprint: true },
    });
  },

  async create(record: NewBookingRecord): Promise<BookingReceipt> {
    try {
      return await prisma.$transaction(async (tx) => {
        // 1. Validate requested services exist and are active.
        const services = await tx.service.findMany({
          where: { slug: { in: record.serviceSlugs }, isActive: true },
          select: { id: true, slug: true, name: true },
        });
        if (services.length !== record.serviceSlugs.length) {
          throw validationError({
            serviceSlugs: "One or more selected services are invalid or unavailable.",
          });
        }

        const selectedServiceIds = services.map((s) => s.id);

        // 2. Validate consultancy staff selections (if provided).
        let staffRows: { id: string; displayName: string; consultancyPriceInr: number | null }[] = [];
        if (record.bookingModel === "CONSULTANCY" && record.selectedStaffIds.length > 0) {
          const sortedStaffIds = [...new Set(record.selectedStaffIds)].sort();
          await tx.$queryRaw(
            Prisma.sql`SELECT "id" FROM "StaffProfile" WHERE "id" IN (${Prisma.join(
              sortedStaffIds.map((id) => Prisma.sql`${id}::uuid`),
            )}) ORDER BY "id" FOR UPDATE`,
          );

          const matchedStaff = await tx.staffProfile.findMany({
            where: {
              id: { in: sortedStaffIds },
              isActive: true,
              isAvailableForConsultancy: true,
            },
            select: {
              id: true,
              displayName: true,
              consultancyPriceInr: true,
              services: {
                where: { serviceId: { in: selectedServiceIds } },
                select: { serviceId: true },
              },
            },
          });
          if (matchedStaff.length !== sortedStaffIds.length) {
            throw validationError({
              selectedStaffIds: "One or more selected staff members are invalid or unavailable.",
            });
          }
          if (matchedStaff.some((st) => st.services.length === 0)) {
            throw validationError({
              selectedStaffIds:
                "One or more selected staff members are not associated with the selected service(s).",
            });
          }
          staffRows = matchedStaff;

          const bookingInterval = parseIntervalOrThrow({
            eventDate: record.eventDate,
            endDate: record.endDate,
            startTime: record.startTime,
            durationLabel: record.durationLabel,
          });
          const conflicts = await findUnavailableStaffIdsForInterval(
            tx,
            sortedStaffIds,
            bookingInterval,
          );
          if (conflicts.size > 0) {
            throw validationError({
              selectedStaffIds:
                "One or more selected bouncers are no longer available for the chosen date and time. Please select another bouncer.",
            });
          }
        }

        // 3. Validate package selections.
        let packageRows: { id: string; name: string; priceInr: number }[] = [];
        if (record.bookingModel === "PACKAGE") {
          const packageIds = record.selectedPackages.map((p) => p.packageId);
          const matchedPackages = await tx.servicePackage.findMany({
            where: { id: { in: packageIds }, isActive: true },
            select: {
              id: true,
              name: true,
              priceInr: true,
              includedServices: {
                where: { serviceId: { in: selectedServiceIds } },
                select: { serviceId: true },
              },
            },
          });
          if (matchedPackages.length !== packageIds.length) {
            throw validationError({
              selectedPackages: "One or more selected packages are invalid or unavailable.",
            });
          }
          if (matchedPackages.some((pkg) => pkg.includedServices.length === 0)) {
            throw validationError({
              selectedPackages:
                "One or more selected packages do not apply to the selected service(s).",
            });
          }
          packageRows = matchedPackages;
        }

        const packageById = new Map(packageRows.map((p) => [p.id, p]));

        // Compute authoritative initial quotation without assuming missing consultancy prices are zero.
        let initialQuotedAmountInr: number | null = null;
        if (record.bookingModel === "PACKAGE" && record.selectedPackages.length > 0) {
          initialQuotedAmountInr = record.selectedPackages.reduce(
            (sum, sel) => sum + packageById.get(sel.packageId)!.priceInr * sel.quantity,
            0,
          );
        } else if (
          staffRows.length > 0 &&
          staffRows.length === record.staffCount &&
          staffRows.every((st) => st.consultancyPriceInr !== null)
        ) {
          initialQuotedAmountInr = staffRows.reduce((sum, st) => sum + (st.consultancyPriceInr ?? 0), 0);
        }

        // 4. Generate atomic, concurrency-safe reference number.
        const seqRows = await tx.$queryRaw<{ n: string }[]>`
          SELECT nextval('booking_reference_seq')::text AS n
        `;
        const referenceNumber = formatBookingReferenceNumber(seqRows[0].n);

        // 5. Persist Booking + selections + initial status history atomically.
        return await tx.booking.create({
          data: {
            referenceNumber,
            bookingModel: record.bookingModel,
            status: "PENDING",
            quotedAmountInr: initialQuotedAmountInr,
            fullName: record.fullName,
            countryIso: record.countryIso,
            countryCallingCode: record.countryCallingCode,
            mobileNumber: record.mobileNumber,
            normalizedPhone: record.normalizedPhone,
            email: record.email,
            eventType: record.eventType,
            eventDate: record.eventDate,
            endDate: record.endDate,
            startTime: record.startTime,
            durationLabel: record.durationLabel,
            venue: record.venue,
            staffCount: record.staffCount,
            notes: record.notes,
            idempotencyKey: record.idempotencyKey,
            requestFingerprint: record.requestFingerprint,
            ipHash: record.ipHash,
            userAgent: record.userAgent,
            services: {
              create: services.map((s) => ({
                serviceId: s.id,
                serviceNameSnapshot: s.name,
              })),
            },
            ...(staffRows.length > 0
              ? {
                  staffSelections: {
                    create: staffRows.map((st) => ({
                      staffProfileId: st.id,
                      staffNameSnapshot: st.displayName,
                      consultancyPriceSnapshot: st.consultancyPriceInr,
                    })),
                  },
                }
              : {}),
            ...(record.selectedPackages.length > 0
              ? {
                  packageSelections: {
                    create: record.selectedPackages.map((sel) => {
                      const pkg = packageById.get(sel.packageId)!;
                      return {
                        packageId: pkg.id,
                        packageNameSnapshot: pkg.name,
                        quantity: sel.quantity,
                        unitPriceInrSnapshot: pkg.priceInr,
                      };
                    }),
                  },
                }
              : {}),
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PENDING",
                note: "Booking request submitted by customer.",
                changedBy: "customer",
              },
            },
          },
          select: RECEIPT_SELECT,
        });
      });
    } catch (error) {
      if (isIdempotencyKeyViolation(error)) throw new DuplicateBookingIdempotencyKeyError();
      throw error;
    }
  },

  async findForTracking(referenceNumber: string, email: string) {
    return prisma.booking.findFirst({
      where: { referenceNumber, email },
      select: {
        referenceNumber: true,
        bookingModel: true,
        status: true,
        statusUpdatedAt: true,
        submittedAt: true,
        eventType: true,
        eventDate: true,
        endDate: true,
        startTime: true,
        durationLabel: true,
        venue: true,
        staffCount: true,
        services: { select: { serviceNameSnapshot: true } },
        staffSelections: {
          select: { staffNameSnapshot: true, consultancyPriceSnapshot: true },
        },
        packageSelections: {
          select: { packageNameSnapshot: true, quantity: true, unitPriceInrSnapshot: true },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
          select: {
            fromStatus: true,
            toStatus: true,
            note: true,
            createdAt: true,
          },
        },
      },
    });
  },

  async listForAdmin(params: AdminBookingListQuery) {
    const where: Prisma.BookingWhereInput = {};
    if (params.status) where.status = params.status;
    if (params.bookingModel) where.bookingModel = params.bookingModel;
    if (params.notificationStatus) where.notificationStatus = params.notificationStatus;
    if (params.q) {
      where.OR = [
        { referenceNumber: { contains: params.q, mode: "insensitive" } },
        { fullName: { contains: params.q, mode: "insensitive" } },
        { normalizedPhone: { contains: params.q, mode: "insensitive" } },
        { mobileNumber: { contains: params.q, mode: "insensitive" } },
        { email: { contains: params.q, mode: "insensitive" } },
        { venue: { contains: params.q, mode: "insensitive" } },
      ];
    }

    const skip = (params.page - 1) * params.pageSize;
    const [items, filteredTotal, totalCount, pendingCount, notificationAttentionCount] =
      await prisma.$transaction([
        prisma.booking.findMany({
          where,
          select: ADMIN_BOOKING_SUMMARY_SELECT,
          orderBy: { submittedAt: "desc" },
          skip,
          take: params.pageSize,
        }),
        prisma.booking.count({ where }),
        prisma.booking.count(),
        prisma.booking.count({ where: { status: "PENDING" } }),
        prisma.booking.count({ where: { notificationStatus: { in: ["FAILED", "ABANDONED"] } } }),
      ]);

    return { items, filteredTotal, totalCount, pendingCount, notificationAttentionCount };
  },

  async listActivePackagesForAdmin() {
    const packages = await prisma.servicePackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        priceInr: true,
        includedStaffCount: true,
        durationLabel: true,
        conditions: true,
        includedServices: {
          select: {
            service: { select: { slug: true, name: true } },
          },
        },
        includedStaff: {
          where: { staffProfile: { isActive: true } },
          select: {
            staffProfile: {
              select: { id: true, displayName: true, serviceCategory: true },
            },
          },
        },
      },
    });

    return packages.map((pkg) => ({
      id: pkg.id,
      code: pkg.code,
      name: pkg.name,
      description: pkg.description,
      priceInr: pkg.priceInr,
      includedStaffCount: pkg.includedStaffCount,
      durationLabel: pkg.durationLabel,
      conditions: pkg.conditions,
      includedServices: pkg.includedServices.map((link) => link.service),
      includedStaff: pkg.includedStaff.map((link) => link.staffProfile),
    }));
  },

  async findByIdForAdmin(id: string) {
    return prisma.booking.findUnique({
      where: { id },
      select: ADMIN_BOOKING_DETAIL_SELECT,
    });
  },

  async updateStatusForAdmin(params: {
    id: string;
    toStatus: BookingStatusValue;
    note?: string;
    changedBy: string;
  }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const current = await tx.booking.findUnique({
          where: { id: params.id },
          select: {
            id: true,
            status: true,
            bookingModel: true,
            eventDate: true,
            endDate: true,
            startTime: true,
            durationLabel: true,
            staffSelections: { select: { staffProfileId: true } },
            packageSelections: {
              select: {
                package: {
                  select: {
                    includedStaff: {
                      select: { staffProfileId: true },
                    },
                  },
                },
              },
            },
            assignments: {
              where: { status: "ACTIVE" },
              select: { staffProfileId: true },
            },
          },
        });
        if (!current) return null;

        if (current.status === params.toStatus) {
          throw validationError({ status: "Booking is already in that status." });
        }
        if (!isValidBookingStatusTransition(current.status, params.toStatus)) {
          throw validationError({
            status: `Cannot transition booking from ${current.status} to ${params.toStatus}.`,
          });
        }

        if (params.toStatus === "CONFIRMED") {
          const alreadyActiveIds = new Set(current.assignments.map((a) => a.staffProfileId));
          const targetIds =
            current.bookingModel === "CONSULTANCY"
              ? current.staffSelections.map((s) => s.staffProfileId)
              : current.packageSelections.flatMap((ps) =>
                  ps.package.includedStaff.map((link) => link.staffProfileId),
                );
          const toAssignIds = [...new Set(targetIds)]
            .filter((id) => !alreadyActiveIds.has(id))
            .sort();

          if (toAssignIds.length > 0) {
            const interval = parseIntervalOrThrow(current);

            await tx.$queryRaw(
              Prisma.sql`SELECT "id" FROM "StaffProfile" WHERE "id" IN (${Prisma.join(
                toAssignIds.map((id) => Prisma.sql`${id}::uuid`),
              )}) ORDER BY "id" FOR UPDATE`,
            );

            const staffRows = await tx.staffProfile.findMany({
              where: { id: { in: toAssignIds } },
              select: { id: true, displayName: true, isActive: true },
            });
            if (staffRows.length !== toAssignIds.length) {
              throw validationError({
                status: "One or more selected bouncers no longer exist and cannot be assigned.",
              });
            }
            for (const st of staffRows) {
              if (!st.isActive) {
                throw validationError({
                  status: `${st.displayName} is inactive and cannot be assigned on confirmation.`,
                });
              }
            }

            const conflicts = await findUnavailableStaffIdsForInterval(
              tx,
              toAssignIds,
              interval,
              params.id,
            );
            if (conflicts.size > 0) {
              const firstConflict = staffRows
                .filter((st) => conflicts.has(st.id))
                .map((st) => `${st.displayName}: ${conflicts.get(st.id)}`)
                .join(" ");
              throw validationError({
                status: firstConflict || "One or more bouncers are unavailable for this booking interval.",
              });
            }

            await tx.bookingAssignment.createMany({
              data: toAssignIds.map((staffProfileId) => ({
                bookingId: params.id,
                staffProfileId,
                status: "ACTIVE",
                eventStartAt: interval.startAt,
                eventEndAt: interval.endAt,
                assignedBy: params.changedBy,
                notes:
                  current.bookingModel === "PACKAGE"
                    ? "Auto-assigned package staff on confirmation"
                    : "Auto-assigned customer-selected staff on confirmation",
              })),
            });
          }
        }

        return tx.booking.update({
          where: { id: params.id },
          data: {
            status: params.toStatus,
            statusUpdatedAt: new Date(),
            statusHistory: {
              create: {
                fromStatus: current.status,
                toStatus: params.toStatus,
                note: params.note ?? null,
                changedBy: params.changedBy,
              },
            },
          },
          select: ADMIN_BOOKING_DETAIL_SELECT,
        });
      });
    } catch (error) {
      if (isPgAssignmentConflict(error)) {
        throw validationError({
          status: "One or more bouncers conflict with another active booking for this time interval.",
        });
      }
      throw error;
    }
  },

  async updateQuotationForAdmin(params: {
    id: string;
    input: AdminBookingQuotationInput;
  }) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id: params.id },
        select: {
          id: true,
          status: true,
          durationLabel: true,
          staffCount: true,
          services: { select: { serviceNameSnapshot: true } },
          staffSelections: { select: { staffNameSnapshot: true, consultancyPriceSnapshot: true } },
        },
      });
      if (!current) return null;

      if (current.status === "COMPLETED" || current.status === "CANCELLED") {
        throw validationError({
          quotedAmountInr: `Cannot update quotation when booking is ${current.status}.`,
        });
      }

      let quotedAmountInr: number;
      let quotationNotes: string | null;
      let snapshot: AdminBookingQuotationSnapshot;

      if (params.input.mode === "EXISTING_PACKAGE") {
        const pkg = await tx.servicePackage.findFirst({
          where: { id: params.input.packageId, isActive: true },
          select: {
            id: true,
            code: true,
            name: true,
            priceInr: true,
            includedStaffCount: true,
            durationLabel: true,
            conditions: true,
            includedServices: {
              select: { service: { select: { name: true } } },
            },
            includedStaff: {
              where: { staffProfile: { isActive: true } },
              select: { staffProfile: { select: { displayName: true } } },
            },
          },
        });

        if (!pkg) {
          throw validationError({
            packageId: "Selected package is invalid or inactive.",
          });
        }

        quotedAmountInr = params.input.quotedAmountInr ?? pkg.priceInr;
        const effectiveConditions = params.input.quotationNotes ?? pkg.conditions ?? null;
        quotationNotes = effectiveConditions;
        const serviceNames = pkg.includedServices.map((s) => s.service.name).join(", ");
        const staffNames = pkg.includedStaff.map((s) => s.staffProfile.displayName).join(", ");

        snapshot = {
          mode: "EXISTING_PACKAGE",
          packageId: pkg.id,
          packageCode: pkg.code,
          packageName: pkg.name,
          serviceDetails:
            serviceNames ||
            current.services.map((s) => s.serviceNameSnapshot).join(", ") ||
            "Standard package services",
          staffDetails: staffNames
            ? `${pkg.includedStaffCount} included staff (${staffNames})`
            : `${pkg.includedStaffCount} included staff`,
          includedStaffCount: pkg.includedStaffCount,
          durationLabel: pkg.durationLabel,
          quotedAmountInr,
          ...(effectiveConditions ? { conditions: effectiveConditions } : {}),
        };
      } else {
        quotedAmountInr = params.input.quotedAmountInr;
        quotationNotes = params.input.quotationNotes ?? null;
        const defaultServices =
          current.services.map((s) => s.serviceNameSnapshot).join(", ") || "As requested";
        const defaultStaff =
          current.staffSelections.length > 0
            ? current.staffSelections
                .map(
                  (s) =>
                    `${s.staffNameSnapshot}${
                      s.consultancyPriceSnapshot ? ` (₹${s.consultancyPriceSnapshot.toLocaleString("en-IN")})` : ""
                    }`,
                )
                .join(", ")
            : `${params.input.includedStaffCount ?? current.staffCount} staff required`;

        snapshot = {
          mode: "CUSTOM",
          serviceDetails: params.input.serviceDetails ?? defaultServices,
          staffDetails: params.input.staffDetails ?? defaultStaff,
          includedStaffCount: params.input.includedStaffCount ?? current.staffCount,
          durationLabel: params.input.durationLabel ?? current.durationLabel,
          quotedAmountInr,
          ...(quotationNotes ? { conditions: quotationNotes } : {}),
        };
      }

      return tx.booking.update({
        where: { id: params.id },
        data: {
          quotedAmountInr,
          quotationNotes,
          quotationSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        },
        select: ADMIN_BOOKING_DETAIL_SELECT,
      });
    });
  },

  async resendNotificationForAdmin(params: { id: string }) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id: params.id },
        select: { id: true, notificationStatus: true },
      });
      if (!current) return null;

      if (current.notificationStatus === "SENT") {
        throw validationError({
          notificationStatus: "Notification has already been sent for this booking.",
        });
      }
      if (current.notificationStatus === "PROCESSING") {
        throw validationError({
          notificationStatus: "A notification attempt is currently in progress.",
        });
      }

      const claimed = await tx.booking.updateMany({
        where: {
          id: params.id,
          notificationStatus: { in: ["PENDING", "FAILED", "ABANDONED"] },
        },
        data: {
          notificationStatus: "PENDING",
          notificationAttempts: 0,
          notificationNextAttemptAt: new Date(),
          notificationLockedUntil: null,
          notificationLastError: null,
        },
      });

      if (claimed.count === 0) {
        throw validationError({
          notificationStatus: "Notification cannot be re-queued in its current state.",
        });
      }

      return tx.booking.findUnique({
        where: { id: params.id },
        select: ADMIN_BOOKING_DETAIL_SELECT,
      });
    });
  },
};
