import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("Stage 3 availability, assignments, replacement & concurrency (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let availabilityRepository: typeof import("@/server/modules/availability/availability.repository").availabilityRepository;
  let assignmentRepository: typeof import("@/server/modules/assignments/assignment.repository").assignmentRepository;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;
  let staffRepository: typeof import("@/server/modules/staff/staff.repository").staffRepository;

  const prefix = `stg3${Date.now()}`;
  const createdServiceIds: string[] = [];
  const createdStaffIds: string[] = [];
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ availabilityRepository } = await import("@/server/modules/availability/availability.repository"));
    ({ assignmentRepository } = await import("@/server/modules/assignments/assignment.repository"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));
    ({ staffRepository } = await import("@/server/modules/staff/staff.repository"));
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdStaffIds.length > 0) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdServiceIds.length > 0) {
      await prisma.service.deleteMany({ where: { id: { in: createdServiceIds } } });
    }
    await prisma.$disconnect();
  });

  it("handles unavailability CRUD, booking interval checks, assignments, replacement, and concurrent overlap blocking", async () => {
    const svcVip = await prisma.service.create({
      data: { slug: `${prefix}-vip`, name: "VIP Protection", icon: "⭐", description: "VIP", sortOrder: 1 },
    });
    const svcOther = await prisma.service.create({
      data: { slug: `${prefix}-other`, name: "Gate Security", icon: "🚪", description: "Gate", sortOrder: 2 },
    });
    createdServiceIds.push(svcVip.id, svcOther.id);

    const makeStaff = async (code: string, name: string, serviceIds: string[], isActive = true) => {
      const s = await staffRepository.createForAdmin({
        displayName: name,
        code,
        serviceCategory: "VIP Protection",
        gender: "Male",
        heightCm: 183,
        weightKg: 85,
        experienceYears: 5,
        specialization: "Close Protection",
        languages: "Tamil, English",
        location: "Salem",
        description: null,
        consultancyPriceInr: 4500,
        isAvailableForConsultancy: true,
        isActive,
        internalSalaryInr: 25000,
        commissionPercentOverride: 10,
        serviceIds,
      });
      createdStaffIds.push(s.id);
      return s;
    };

    const st1 = await makeStaff(`${prefix}-S1`, `${prefix} Arjun`, [svcVip.id]);
    const st2 = await makeStaff(`${prefix}-S2`, `${prefix} Vikram`, [svcVip.id]);
    const st3 = await makeStaff(`${prefix}-S3`, `${prefix} Karthik`, [svcVip.id]);
    const stIncompatible = await makeStaff(`${prefix}-S4`, `${prefix} GateOnly`, [svcOther.id]);
    const stInactive = await makeStaff(`${prefix}-S5`, `${prefix} Inactive`, [svcVip.id], false);

    // 1. Availability CRUD: partial-day & full-day, overlap rejection, edit, cancel
    const unavail = await availabilityRepository.createForAdmin(
      {
        staffProfileId: st1.id,
        date: "2027-04-10",
        endDate: null,
        isFullDay: false,
        startTime: "17:00",
        endTime: "21:00",
        reason: "Personal commitment",
      },
      "admin-1",
    );
    expect(unavail.isActive).toBe(true);

    // Overlapping unavailability rejected
    await expect(
      availabilityRepository.createForAdmin(
        {
          staffProfileId: st1.id,
          date: "2027-04-10",
          endDate: null,
          isFullDay: true,
          startTime: null,
          endTime: null,
          reason: "Overlap",
        },
        "admin-1",
      ),
    ).rejects.toThrowError(AppError);

    // Edit & cancel unavailability
    const editedUnavail = await availabilityRepository.updateForAdmin(unavail.id, {
      staffProfileId: st1.id,
      date: "2027-04-10",
      endDate: null,
      isFullDay: true,
      startTime: null,
      endTime: null,
      reason: "Full day leave",
    });
    expect(editedUnavail?.isFullDay).toBe(true);

    // 2. Create bookings (bookingA & overlapping bookingB on 2027-04-10, plus non-overlapping bookingC)
    const createBooking = async (suffix: string, eventDate: string, startTime: string, durationLabel: string, endDate: string | null = null) => {
      const b = await bookingRepository.create({
        bookingModel: "CONSULTANCY",
        fullName: `${prefix} Client ${suffix}`,
        countryIso: "IN",
        countryCallingCode: "+91",
        mobileNumber: "9876543210",
        normalizedPhone: "+919876543210",
        email: `${prefix}-${suffix}@example.com`,
        eventType: "Wedding",
        eventDate: new Date(`${eventDate}T00:00:00.000Z`),
        endDate: endDate ? new Date(`${endDate}T00:00:00.000Z`) : null,
        startTime,
        durationLabel,
        venue: "Salem Hall",
        staffCount: 2,
        notes: null,
        idempotencyKey: `${prefix}-idem-${suffix}`,
        requestFingerprint: suffix.padEnd(64, "a").slice(0, 64),
        ipHash: null,
        userAgent: null,
        serviceSlugs: [svcVip.slug],
        selectedStaffIds: [],
        selectedPackages: [],
      });
      createdBookingIds.push(b.id);
      return b;
    };

    const bookingA = await createBooking("a", "2027-04-10", "18:00", "4 hours"); // 18:00-22:00 IST
    const bookingB = await createBooking("b", "2027-04-10", "19:00", "4 hours"); // overlaps bookingA
    const bookingC = await createBooking("c", "2027-04-11", "10:00", "4 hours"); // next day, no overlap
    const bookingMulti = await createBooking("m", "2027-04-09", "09:00", "Multiple days", "2027-04-11"); // overlaps 2027-04-10!

    // Move bookingA to CONFIRMED manually
    await bookingRepository.updateStatusForAdmin({
      id: bookingA.id,
      toStatus: "CONFIRMED",
      changedBy: "admin-1",
    });

    // 3. Availability check on bookingA: st1 unavailable, st2/st3 available, stIncompatible incompatible, stInactive inactive
    const availA = await assignmentRepository.checkBookingAvailability(bookingA.id);
    expect(availA?.staff.find((s) => s.id === st1.id)?.isAvailable).toBe(false);
    expect(availA?.staff.find((s) => s.id === st2.id)?.isAvailable).toBe(true);
    expect(availA?.staff.find((s) => s.id === st3.id)?.isAvailable).toBe(true);
    expect(availA?.staff.find((s) => s.id === stIncompatible.id)?.isAvailable).toBe(false);
    expect(availA?.staff.find((s) => s.id === stInactive.id)?.isAvailable).toBe(false);

    // Multi-day booking check catches st1's unavailability on 2027-04-10
    const availMulti = await assignmentRepository.checkBookingAvailability(bookingMulti.id);
    expect(availMulti?.isMultiDay).toBe(true);
    expect(availMulti?.staff.find((s) => s.id === st1.id)?.isAvailable).toBe(false);

    // 4. Reject assigning unavailable / inactive / incompatible staff, and reject markStaffAssigned on PENDING bookingB
    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingA.id,
        staffIds: [st1.id],
        markStaffAssigned: false,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingA.id,
        staffIds: [stIncompatible.id],
        markStaffAssigned: false,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingA.id,
        staffIds: [stInactive.id],
        markStaffAssigned: false,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingB.id,
        staffIds: [st2.id],
        markStaffAssigned: true, // bookingB is PENDING, not CONFIRMED
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // 5. Assign multiple staff (st2, st3) to CONFIRMED bookingA and move to STAFF_ASSIGNED
    const assignedA = await assignmentRepository.assignStaffToBooking({
      bookingId: bookingA.id,
      staffIds: [st2.id, st3.id],
      notes: "Primary team",
      markStaffAssigned: true,
      adminId: "admin-1",
    });
    expect(assignedA.status).toBe("STAFF_ASSIGNED");
    expect(assignedA.assignments.filter((a) => a.status === "ACTIVE")).toHaveLength(2);

    // Prevent duplicate active assignment on same booking
    await expect(
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingA.id,
        staffIds: [st2.id],
        markStaffAssigned: false,
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // Non-overlapping back-to-back bookingC (2027-04-11 10:00-14:00) & bookingD (2027-04-11 14:00-18:00) succeed for st2
    const bookingD = await createBooking("d", "2027-04-11", "14:00", "4 hours");
    const assignedC = await assignmentRepository.assignStaffToBooking({
      bookingId: bookingC.id,
      staffIds: [st2.id],
      markStaffAssigned: false,
      adminId: "admin-1",
    });
    expect(assignedC.assignments.filter((a) => a.status === "ACTIVE")).toHaveLength(1);

    const assignedD = await assignmentRepository.assignStaffToBooking({
      bookingId: bookingD.id,
      staffIds: [st2.id],
      markStaffAssigned: false,
      adminId: "admin-1",
    });
    expect(assignedD.assignments.filter((a) => a.status === "ACTIVE")).toHaveLength(1);

    // Reject creating unavailability that conflicts with st2's active assignment on 2027-04-11
    await expect(
      availabilityRepository.createForAdmin(
        {
          staffProfileId: st2.id,
          date: "2027-04-11",
          endDate: null,
          isFullDay: true,
          startTime: null,
          endTime: null,
          reason: "Should fail due to active assignment",
        },
        "admin-1",
      ),
    ).rejects.toThrowError(AppError);

    // 6. Cancel st1's unavailability, then test replacement + rollback on failure
    await availabilityRepository.setActiveForAdmin(unavail.id, false, "admin-1");
    const st3Assignment = assignedA.assignments.find((a) => a.staffProfileId === st3.id && a.status === "ACTIVE")!;

    // Reject replacing with stInactive (transaction rolls back; st3 stays ACTIVE)
    await expect(
      assignmentRepository.replaceBookingAssignment({
        bookingId: bookingA.id,
        assignmentId: st3Assignment.id,
        replacementStaffId: stInactive.id,
        reason: "Should rollback",
        adminId: "admin-1",
      }),
    ).rejects.toThrowError(AppError);

    // Replace st3 with st1 -> st3 becomes REPLACED in history, st1 becomes ACTIVE
    const replacedA = await assignmentRepository.replaceBookingAssignment({
      bookingId: bookingA.id,
      assignmentId: st3Assignment.id,
      replacementStaffId: st1.id,
      reason: "Shift swap",
      adminId: "admin-1",
    });
    const activeAfterReplace = replacedA.assignments.filter((a) => a.status === "ACTIVE");
    const historyAfterReplace = replacedA.assignments.filter((a) => a.status === "REPLACED");
    expect(activeAfterReplace.map((a) => a.staffProfileId).sort()).toEqual([st1.id, st2.id].sort());
    expect(historyAfterReplace).toHaveLength(1);
    expect(historyAfterReplace[0].replacementReason).toBe("Shift swap");
    expect(historyAfterReplace[0].replacedAt).not.toBeNull();

    // 7. Concurrency test: simultaneous assignment of st3 to overlapping bookingB and bookingMulti -> strictly 1 succeeds!
    const concurrentResults = await Promise.allSettled([
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingB.id,
        staffIds: [st3.id],
        markStaffAssigned: false,
        adminId: "admin-concurrent-1",
      }),
      assignmentRepository.assignStaffToBooking({
        bookingId: bookingMulti.id,
        staffIds: [st3.id],
        markStaffAssigned: false,
        adminId: "admin-concurrent-2",
      }),
    ]);
    const fulfilled = concurrentResults.filter((r) => r.status === "fulfilled");
    const rejected = concurrentResults.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });
});
