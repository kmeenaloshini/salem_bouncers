import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";

import { parseBookingEventInterval } from "@/lib/booking-interval";

const mocks = vi.hoisted(() => ({
  tx: {
    service: { findMany: vi.fn() },
    staffProfile: { findMany: vi.fn(), findUnique: vi.fn() },
    servicePackage: { findMany: vi.fn() },
    staffUnavailability: { findMany: vi.fn() },
    bookingAssignment: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    bookingStaffSelection: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
    booking: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
  prisma: {
    $transaction: vi.fn(),
    service: { findMany: vi.fn() },
    staffProfile: { findMany: vi.fn() },
    servicePackage: { findMany: vi.fn() },
    staffUnavailability: { findMany: vi.fn() },
    bookingAssignment: { findMany: vi.fn() },
    bookingStaffSelection: { findMany: vi.fn() },
    booking: { findUnique: vi.fn() },
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: mocks.prisma,
}));

import {
  bookingRepository,
  findUnavailableStaffIdsForInterval,
  RESERVING_BOOKING_STATUSES,
  type NewBookingRecord,
} from "@/server/modules/bookings/booking.repository";
import { assignmentRepository } from "@/server/modules/assignments/assignment.repository";

const SVC_A = "550e8400-e29b-41d4-a716-446655440001";
const SVC_B = "550e8400-e29b-41d4-a716-446655440002";
const STAFF_1 = "550e8400-e29b-41d4-a716-446655440011";
const PKG_1 = "550e8400-e29b-41d4-a716-446655440021";

function baseRecord(overrides: Partial<NewBookingRecord> = {}): NewBookingRecord {
  return {
    bookingModel: "CONSULTANCY",
    fullName: "Arun Kumar",
    countryIso: "IN",
    countryCallingCode: "+91",
    mobileNumber: "9876543210",
    normalizedPhone: "+919876543210",
    email: "arun@example.com",
    eventType: "Wedding",
    eventDate: new Date("2027-01-15T00:00:00.000Z"),
    endDate: null,
    startTime: "18:00",
    durationLabel: "4 hours",
    venue: "Salem Convention Hall",
    staffCount: 1,
    serviceSlugs: ["celebrity-vip-bouncers"],
    selectedStaffIds: [],
    selectedPackages: [],
    notes: null,
    idempotencyKey: "idem-1",
    requestFingerprint: "fp-1",
    ipHash: null,
    userAgent: null,
    ...overrides,
  };
}

describe("bookingRepository.create service-to-staff & package validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.tx) => Promise<unknown>) =>
      fn(mocks.tx),
    );
    mocks.tx.staffUnavailability.findMany.mockResolvedValue([]);
    mocks.tx.bookingAssignment.findMany.mockResolvedValue([]);
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValue([]);
    mocks.prisma.staffUnavailability.findMany.mockResolvedValue([]);
    mocks.prisma.bookingAssignment.findMany.mockResolvedValue([]);
    mocks.prisma.bookingStaffSelection.findMany.mockResolvedValue([]);
    mocks.prisma.service.findMany.mockResolvedValue([]);
    mocks.prisma.staffProfile.findMany.mockResolvedValue([]);
    mocks.prisma.servicePackage.findMany.mockResolvedValue([]);
    mocks.tx.$queryRaw.mockResolvedValue([{ n: "1001" }]);
    mocks.tx.booking.create.mockResolvedValue({
      id: "bkg-1",
      referenceNumber: "SB-BKG-001001",
      bookingModel: "CONSULTANCY",
      status: "PENDING",
      submittedAt: new Date("2026-12-18T10:00:00Z"),
    });
  });

  it("allows Consultancy staff linked to at least one of multiple selected services", async () => {
    mocks.tx.service.findMany.mockResolvedValue([
      { id: SVC_A, slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
      { id: SVC_B, slug: "wedding-events", name: "Wedding Events" },
    ]);
    mocks.tx.staffProfile.findMany.mockResolvedValue([
      {
        id: STAFF_1,
        displayName: "Demo Officer",
        consultancyPriceInr: 4500,
        services: [{ serviceId: SVC_B }],
      },
    ]);

    const receipt = await bookingRepository.create(
      baseRecord({
        serviceSlugs: ["celebrity-vip-bouncers", "wedding-events"],
        selectedStaffIds: [STAFF_1],
      }),
    );
    expect(receipt.referenceNumber).toBe("SB-BKG-001001");
    expect(mocks.tx.booking.create).toHaveBeenCalledTimes(1);
  });

  it("rejects Consultancy staff not linked to any selected service without creating a booking", async () => {
    mocks.tx.service.findMany.mockResolvedValue([
      { id: SVC_A, slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
    ]);
    mocks.tx.staffProfile.findMany.mockResolvedValue([
      {
        id: STAFF_1,
        displayName: "Unrelated Officer",
        consultancyPriceInr: 4500,
        services: [], // not linked to SVC_A
      },
    ]);

    await expect(
      bookingRepository.create(baseRecord({ selectedStaffIds: [STAFF_1] })),
    ).rejects.toBeInstanceOf(AppError);
    expect(mocks.tx.booking.create).not.toHaveBeenCalled();
  });

  it("rejects inactive or unavailable Consultancy staff", async () => {
    mocks.tx.service.findMany.mockResolvedValue([
      { id: SVC_A, slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
    ]);
    mocks.tx.staffProfile.findMany.mockResolvedValue([]);

    await expect(
      bookingRepository.create(baseRecord({ selectedStaffIds: [STAFF_1] })),
    ).rejects.toBeInstanceOf(AppError);
    expect(mocks.tx.booking.create).not.toHaveBeenCalled();
  });

  it("allows Package linked to at least one selected service and rejects unrelated or inactive packages", async () => {
    mocks.tx.service.findMany.mockResolvedValue([
      { id: SVC_A, slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
      { id: SVC_B, slug: "wedding-events", name: "Wedding Events" },
    ]);
    mocks.tx.servicePackage.findMany.mockResolvedValueOnce([
      {
        id: PKG_1,
        name: "Gold",
        priceInr: 12000,
        includedServices: [{ serviceId: SVC_B }],
      },
    ]);

    const ok = await bookingRepository.create(
      baseRecord({
        bookingModel: "PACKAGE",
        serviceSlugs: ["celebrity-vip-bouncers", "wedding-events"],
        selectedPackages: [{ packageId: PKG_1, quantity: 1 }],
      }),
    );
    expect(ok.referenceNumber).toBe("SB-BKG-001001");

    // Unrelated package
    mocks.tx.servicePackage.findMany.mockResolvedValueOnce([
      {
        id: PKG_1,
        name: "Unrelated Pkg",
        priceInr: 12000,
        includedServices: [],
      },
    ]);
    await expect(
      bookingRepository.create(
        baseRecord({
          bookingModel: "PACKAGE",
          serviceSlugs: ["celebrity-vip-bouncers"],
          selectedPackages: [{ packageId: PKG_1, quantity: 1 }],
        }),
      ),
    ).rejects.toBeInstanceOf(AppError);

    // Inactive package
    mocks.tx.servicePackage.findMany.mockResolvedValueOnce([]);
    await expect(
      bookingRepository.create(
        baseRecord({
          bookingModel: "PACKAGE",
          serviceSlugs: ["celebrity-vip-bouncers"],
          selectedPackages: [{ packageId: PKG_1, quantity: 1 }],
        }),
      ),
    ).rejects.toBeInstanceOf(AppError);

    expect(mocks.tx.booking.create).toHaveBeenCalledTimes(1);
  });

  it("locks selected StaffProfile rows in sorted order before checking availability and rejects conflicting PENDING bookings", async () => {
    const STAFF_2 = "550e8400-e29b-41d4-a716-446655440005"; // sorts before STAFF_1 (...0011)
    mocks.tx.service.findMany.mockResolvedValue([
      { id: SVC_A, slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
    ]);
    mocks.tx.staffProfile.findMany.mockResolvedValue([
      { id: STAFF_2, displayName: "Officer Two", consultancyPriceInr: 4000, services: [{ serviceId: SVC_A }] },
      { id: STAFF_1, displayName: "Officer One", consultancyPriceInr: 4500, services: [{ serviceId: SVC_A }] },
    ]);
    // Conflicting PENDING booking within the 1-hour buffer (ends at 17:00 IST, requested starts 18:00 IST)
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValue([
      {
        staffProfileId: STAFF_1,
        booking: {
          id: "existing-bkg-1",
          referenceNumber: "SB-BKG-000999",
          eventDate: new Date("2027-01-15T00:00:00.000Z"),
          endDate: null,
          startTime: "13:00",
          durationLabel: "4 hours",
        },
      },
    ]);

    await expect(
      bookingRepository.create(
        baseRecord({
          staffCount: 2,
          selectedStaffIds: [STAFF_1, STAFF_2],
        }),
      ),
    ).rejects.toBeInstanceOf(AppError);

    expect(mocks.tx.booking.create).not.toHaveBeenCalled();
    // Row lock ($queryRaw) ran with sorted IDs before staffProfile/conflict checks
    expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(1);
    const lockQueryArg = mocks.tx.$queryRaw.mock.calls[0][0];
    expect(JSON.stringify(lockQueryArg)).toContain("FOR UPDATE");
    expect(mocks.tx.staffProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: [STAFF_2, STAFF_1] } }),
      }),
    );
  });
});

describe("findUnavailableStaffIdsForInterval & getCatalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.staffUnavailability.findMany.mockResolvedValue([]);
    mocks.prisma.bookingAssignment.findMany.mockResolvedValue([]);
    mocks.prisma.bookingStaffSelection.findMany.mockResolvedValue([]);
  });

  it("reserves staff for PENDING, UNDER_REVIEW, QUOTATION_SHARED, CONFIRMED, STAFF_ASSIGNED and excludes CANCELLED/COMPLETED and excludeBookingId", async () => {
    expect(RESERVING_BOOKING_STATUSES).toEqual([
      "PENDING",
      "UNDER_REVIEW",
      "QUOTATION_SHARED",
      "CONFIRMED",
      "STAFF_ASSIGNED",
    ]);

    const interval = parseBookingEventInterval({
      eventDate: new Date("2027-01-15T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
    });

    mocks.prisma.bookingStaffSelection.findMany.mockResolvedValue([
      {
        staffProfileId: STAFF_1,
        booking: {
          id: "bkg-2",
          referenceNumber: "SB-BKG-001002",
          eventDate: new Date("2027-01-15T00:00:00.000Z"),
          endDate: null,
          startTime: "22:30", // inside 1-hour after-buffer (22:00 + 1h = 23:00)
          durationLabel: "4 hours",
        },
      },
    ]);

    const conflicts = await findUnavailableStaffIdsForInterval(
      mocks.prisma as never,
      [STAFF_1],
      interval,
      "exclude-this-booking-id",
    );

    expect(conflicts.has(STAFF_1)).toBe(true);
    expect(mocks.prisma.bookingStaffSelection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          bookingId: { not: "exclude-this-booking-id" },
          booking: expect.objectContaining({ status: { in: [...RESERVING_BOOKING_STATUSES] } }),
        }),
      }),
    );
  });

  it("filters inactive service associations in getCatalog and uses OR (some) matching", async () => {
    mocks.prisma.service.findMany.mockResolvedValue([]);
    mocks.prisma.staffProfile.findMany.mockResolvedValue([]);
    mocks.prisma.servicePackage.findMany.mockResolvedValue([]);

    await bookingRepository.getCatalog({
      serviceSlugs: ["celebrity-vip-bouncers", "wedding-events"],
    });

    expect(mocks.prisma.staffProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          isAvailableForConsultancy: true,
          services: {
            some: {
              service: {
                slug: { in: ["celebrity-vip-bouncers", "wedding-events"] },
                isActive: true,
              },
            },
          },
        }),
        select: expect.objectContaining({
          services: expect.objectContaining({
            where: { service: { isActive: true } },
          }),
        }),
      }),
    );
  });

  it("scopes getCatalog queries by mode (CONSULTANCY vs PACKAGE vs omitted)", async () => {
    mocks.prisma.service.findMany.mockResolvedValue([]);
    mocks.prisma.staffProfile.findMany.mockResolvedValue([
      {
        id: STAFF_1,
        code: "SB-1",
        displayName: "Officer One",
        photoUrl: null,
        serviceCategory: "PSO",
        gender: "Male",
        heightCm: 180,
        weightKg: 80,
        experienceYears: 5,
        specialization: null,
        languages: null,
        location: null,
        description: null,
        consultancyPriceInr: 2000,
        services: [],
      },
    ]);
    mocks.prisma.servicePackage.findMany.mockResolvedValue([]);

    // CONSULTANCY mode: queries staff & availability, skips packages
    await bookingRepository.getCatalog({
      mode: "CONSULTANCY",
      serviceSlugs: ["pso"],
      eventDate: "2027-01-15",
      startTime: "18:00",
      duration: "4 hours",
    });
    expect(mocks.prisma.staffProfile.findMany).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.bookingStaffSelection.findMany).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.servicePackage.findMany).not.toHaveBeenCalled();

    vi.clearAllMocks();
    mocks.prisma.service.findMany.mockResolvedValue([]);
    mocks.prisma.servicePackage.findMany.mockResolvedValue([]);

    // PACKAGE mode: queries packages, skips staff & availability
    await bookingRepository.getCatalog({
      mode: "PACKAGE",
      serviceSlugs: ["pso"],
      eventDate: "2027-01-15",
      startTime: "18:00",
      duration: "4 hours",
    });
    expect(mocks.prisma.servicePackage.findMany).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.staffProfile.findMany).not.toHaveBeenCalled();
    expect(mocks.prisma.bookingStaffSelection.findMany).not.toHaveBeenCalled();

    vi.clearAllMocks();
    mocks.prisma.service.findMany.mockResolvedValue([]);
    mocks.prisma.staffProfile.findMany.mockResolvedValue([]);
    mocks.prisma.servicePackage.findMany.mockResolvedValue([]);

    // Omitted mode: preserves existing behavior querying both
    await bookingRepository.getCatalog({ serviceSlugs: ["pso"] });
    expect(mocks.prisma.staffProfile.findMany).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.servicePackage.findMany).toHaveBeenCalledTimes(1);
  });

  it("applies conservative +-1 day IST date pre-filter on bookingStaffSelection", async () => {
    const interval = parseBookingEventInterval({
      eventDate: new Date("2027-01-15T00:00:00.000Z"),
      endDate: null,
      startTime: "22:00",
      durationLabel: "4 hours",
    });

    await findUnavailableStaffIdsForInterval(mocks.prisma as never, [STAFF_1], interval);

    expect(mocks.prisma.bookingStaffSelection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          booking: expect.objectContaining({
            status: { in: [...RESERVING_BOOKING_STATUSES] },
            eventDate: { lte: new Date("2027-01-17T00:00:00.000Z") },
            OR: [
              { endDate: { gte: new Date("2027-01-14T00:00:00.000Z") } },
              { endDate: null, eventDate: { gte: new Date("2027-01-14T00:00:00.000Z") } },
            ],
          }),
        }),
      }),
    );
  });
});

describe("assignmentRepository unified availability & concurrency rules", () => {
  const TARGET_BKG = "550e8400-e29b-41d4-a716-446655440099";
  const STAFF_2 = "550e8400-e29b-41d4-a716-446655440005";

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.tx) => Promise<unknown>) =>
      fn(mocks.tx),
    );
    mocks.tx.staffUnavailability.findMany.mockResolvedValue([]);
    mocks.tx.bookingAssignment.findMany.mockResolvedValue([]);
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValue([]);
    mocks.prisma.staffUnavailability.findMany.mockResolvedValue([]);
    mocks.prisma.bookingAssignment.findMany.mockResolvedValue([]);
    mocks.prisma.bookingStaffSelection.findMany.mockResolvedValue([]);
    mocks.tx.booking.findUnique.mockResolvedValue({
      id: TARGET_BKG,
      referenceNumber: "SB-BKG-002000",
      status: "CONFIRMED",
      staffCount: 1,
      eventDate: new Date("2027-01-15T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
      services: [{ serviceId: SVC_A }],
      assignments: [],
    });
    mocks.tx.staffProfile.findMany.mockResolvedValue([
      { id: STAFF_2, displayName: "Officer Two", isActive: true, services: [{ serviceId: SVC_A }] },
      { id: STAFF_1, displayName: "Officer One", isActive: true, services: [{ serviceId: SVC_A }] },
    ]);
  });

  it("assignStaffToBooking locks sorted staff IDs and rejects BookingStaffSelection 1-hour buffer conflicts while excluding target booking", async () => {
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValueOnce([
      {
        staffProfileId: STAFF_1,
        booking: {
          id: "other-pending-bkg",
          referenceNumber: "SB-BKG-001500",
          eventDate: new Date("2027-01-15T00:00:00.000Z"),
          endDate: null,
          startTime: "23:00", // exactly 1 hour after 18:00-22:00 -> conflict!
          durationLabel: "4 hours",
        },
      },
    ]);

    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: TARGET_BKG,
        staffIds: [STAFF_1, STAFF_2],
        markStaffAssigned: false,
        adminId: "admin-1",
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.tx.bookingStaffSelection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          bookingId: { not: TARGET_BKG },
          booking: expect.objectContaining({ status: { in: [...RESERVING_BOOKING_STATUSES] } }),
        }),
      }),
    );
    expect(mocks.tx.bookingAssignment.create).not.toHaveBeenCalled();
  });

  it("assignStaffToBooking allows >1h gap and creates assignment", async () => {
    mocks.tx.staffProfile.findMany.mockResolvedValueOnce([
      { id: STAFF_1, displayName: "Officer One", isActive: true, services: [{ serviceId: SVC_A }] },
    ]);
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValueOnce([
      {
        staffProfileId: STAFF_1,
        booking: {
          id: "other-bkg-far",
          referenceNumber: "SB-BKG-001501",
          eventDate: new Date("2027-01-15T00:00:00.000Z"),
          endDate: null,
          startTime: "23:01", // >1h after 22:00 -> allowed
          durationLabel: "2 hours",
        },
      },
    ]);

    const res = await assignmentRepository.assignStaffToBooking({
      bookingId: TARGET_BKG,
      staffIds: [STAFF_1],
      markStaffAssigned: false,
      adminId: "admin-1",
    });

    expect(res.id).toBe(TARGET_BKG);
    expect(mocks.tx.bookingAssignment.create).toHaveBeenCalledTimes(1);
  });

  it("replaceBookingAssignment enforces 1-hour buffer & reserving BookingStaffSelection conflicts", async () => {
    mocks.tx.bookingAssignment.findFirst
      .mockResolvedValueOnce({ id: "assign-1", staffProfileId: STAFF_2, status: "ACTIVE" })
      .mockResolvedValueOnce(null);
    mocks.tx.staffProfile.findUnique.mockResolvedValue({
      id: STAFF_1,
      displayName: "Officer One",
      isActive: true,
      services: [{ serviceId: SVC_A }],
    });
    mocks.tx.bookingStaffSelection.findMany.mockResolvedValueOnce([
      {
        staffProfileId: STAFF_1,
        booking: {
          id: "other-under-review",
          referenceNumber: "SB-BKG-001600",
          eventDate: new Date("2027-01-15T00:00:00.000Z"),
          endDate: null,
          startTime: "13:00", // ends 17:00 = 1h before 18:00 -> conflict!
          durationLabel: "4 hours",
        },
      },
    ]);

    await expect(
      assignmentRepository.replaceBookingAssignment({
        bookingId: TARGET_BKG,
        assignmentId: "assign-1",
        replacementStaffId: STAFF_1,
        adminId: "admin-1",
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mocks.tx.bookingAssignment.create).not.toHaveBeenCalled();
  });

  it("checkBookingAvailability filters inactive service associations and passes bookingId", async () => {
    mocks.prisma.booking.findUnique.mockResolvedValue({
      id: TARGET_BKG,
      referenceNumber: "SB-BKG-002000",
      status: "CONFIRMED",
      eventDate: new Date("2027-01-15T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
      staffCount: 1,
      services: [{ serviceId: SVC_A, serviceNameSnapshot: "VIP" }],
      staffSelections: [],
      assignments: [],
    });
    mocks.prisma.staffProfile.findMany.mockResolvedValue([
      {
        id: STAFF_1,
        code: "SB-1",
        displayName: "Officer One",
        photoUrl: null,
        serviceCategory: "VIP",
        specialization: null,
        isActive: true,
        services: [], // inactive service filtered out by Prisma where
      },
    ]);

    const avail = await assignmentRepository.checkBookingAvailability(TARGET_BKG);
    expect(avail?.staff[0].isAvailable).toBe(false);
    expect(mocks.prisma.staffProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          services: expect.objectContaining({
            where: { service: { isActive: true } },
          }),
        }),
      }),
    );
    expect(mocks.prisma.bookingStaffSelection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ bookingId: { not: TARGET_BKG } }),
      }),
    );
  });
});
