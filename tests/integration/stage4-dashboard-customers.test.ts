import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("Stage 4 dashboard & customer management (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let dashboardRepository: typeof import("@/server/modules/dashboard/dashboard.repository").dashboardRepository;
  let customerRepository: typeof import("@/server/modules/customers/customer.repository").customerRepository;
  let customerAdminService: typeof import("@/server/modules/customers/customer.admin.service").customerAdminService;
  let resolveDashboardPeriod: typeof import("@/server/modules/dashboard/dashboard.admin.schema").resolveDashboardPeriod;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;
  let staffRepository: typeof import("@/server/modules/staff/staff.repository").staffRepository;
  let assignmentRepository: typeof import("@/server/modules/assignments/assignment.repository").assignmentRepository;
  let logger: typeof import("@/server/lib/logger").logger;

  const prefix = `stg4${Date.now()}`;
  const createdServiceIds: string[] = [];
  const createdStaffIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdEnquiryIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ dashboardRepository } = await import("@/server/modules/dashboard/dashboard.repository"));
    ({ customerRepository } = await import("@/server/modules/customers/customer.repository"));
    ({ customerAdminService } = await import("@/server/modules/customers/customer.admin.service"));
    ({ resolveDashboardPeriod } = await import("@/server/modules/dashboard/dashboard.admin.schema"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));
    ({ staffRepository } = await import("@/server/modules/staff/staff.repository"));
    ({ assignmentRepository } = await import("@/server/modules/assignments/assignment.repository"));
    ({ logger } = await import("@/server/lib/logger"));
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdEnquiryIds.length > 0) {
      await prisma.enquiry.deleteMany({ where: { id: { in: createdEnquiryIds } } });
    }
    if (createdStaffIds.length > 0) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdServiceIds.length > 0) {
      await prisma.service.deleteMany({ where: { id: { in: createdServiceIds } } });
    }
    await prisma.$disconnect();
  });

  it("computes dashboard aggregations and aggregates customers by normalized phone without merging conflicting phones", async () => {
    const svc = await prisma.service.create({
      data: { slug: `${prefix}-vip`, name: "VIP Security", icon: "⭐", description: "VIP", sortOrder: 1 },
    });
    createdServiceIds.push(svc.id);

    const staff = await staffRepository.createForAdmin({
      displayName: `${prefix} Staff`,
      code: `${prefix}-ST1`,
      serviceCategory: "VIP Security",
      gender: "Male",
      heightCm: 184,
      weightKg: 86,
      experienceYears: 5,
      specialization: "VIP Escort",
      languages: "Tamil",
      location: "Salem",
      description: null,
      consultancyPriceInr: 4500,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 28000,
      commissionPercentOverride: 12,
      serviceIds: [svc.id],
    });
    createdStaffIds.push(staff.id);

    const phoneA = `+919111${String(Date.now()).slice(-6)}`;
    const phoneB = `+919222${String(Date.now()).slice(-6)}`;
    const phoneEnqOnly = `+919333${String(Date.now()).slice(-6)}`;
    const sharedEmail = `${prefix}-shared@example.com`;

    // Two bookings + 1 enquiry on phoneA (same customer)
    const b1 = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Customer A`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: phoneA.slice(3),
      normalizedPhone: phoneA,
      email: sharedEmail,
      eventType: "Wedding",
      eventDate: new Date("2027-06-10T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "6 hours",
      venue: "Salem Hall 1",
      staffCount: 2,
      notes: null,
      idempotencyKey: `${prefix}-b1`,
      requestFingerprint: "a".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc.slug],
      selectedStaffIds: [],
      selectedPackages: [],
    });
    const b2 = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Customer A`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: phoneA.slice(3),
      normalizedPhone: phoneA,
      email: sharedEmail,
      eventType: "Corporate",
      eventDate: new Date("2027-06-20T00:00:00.000Z"),
      endDate: null,
      startTime: "10:00",
      durationLabel: "4 hours",
      venue: "Salem Hall 2",
      staffCount: 1,
      notes: null,
      idempotencyKey: `${prefix}-b2`,
      requestFingerprint: "b".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc.slug],
      selectedStaffIds: [],
      selectedPackages: [],
    });
    // Conflicting phoneB using the SAME sharedEmail -> must NOT merge with phoneA
    const b3 = await bookingRepository.create({
      bookingModel: "CONSULTANCY",
      fullName: `${prefix} Customer B`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: phoneB.slice(3),
      normalizedPhone: phoneB,
      email: sharedEmail,
      eventType: "Private security",
      eventDate: new Date("2027-06-25T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
      venue: "Salem Hall 3",
      staffCount: 1,
      notes: null,
      idempotencyKey: `${prefix}-b3`,
      requestFingerprint: "c".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc.slug],
      selectedStaffIds: [],
      selectedPackages: [],
    });
    createdBookingIds.push(b1.id, b2.id, b3.id);

    // Move b1 to CONFIRMED (unassigned, staffCount=2) and b2 to CONFIRMED + assigned (staffCount=1)
    await bookingRepository.updateStatusForAdmin({
      id: b1.id,
      toStatus: "CONFIRMED",
      changedBy: "admin-1",
    });
    await bookingRepository.updateStatusForAdmin({
      id: b2.id,
      toStatus: "CONFIRMED",
      changedBy: "admin-1",
    });
    await assignmentRepository.assignStaffToBooking({
      bookingId: b2.id,
      staffIds: [staff.id],
      markStaffAssigned: true,
      adminId: "admin-1",
    });

    const e1 = await prisma.enquiry.create({
      data: {
        referenceNumber: `SB-ENQ-${Date.now().toString().slice(-6)}1`,
        fullName: `${prefix} Customer A`,
        countryIso: "IN",
        countryCallingCode: "+91",
        mobileNumber: phoneA.slice(3),
        normalizedPhone: phoneA,
        email: sharedEmail,
        message: "Follow-up",
        consentGiven: true,
        consentGivenAt: new Date(),
        consentVersion: "2026-12-v1",
        idempotencyKey: `${prefix}-e1`,
        requestFingerprint: "d".repeat(64),
      },
    });
    // Enquiry-only customer without optional email
    const e2 = await prisma.enquiry.create({
      data: {
        referenceNumber: `SB-ENQ-${Date.now().toString().slice(-6)}2`,
        fullName: `${prefix} EnquiryOnly`,
        countryIso: "IN",
        countryCallingCode: "+91",
        mobileNumber: phoneEnqOnly.slice(3),
        normalizedPhone: phoneEnqOnly,
        email: null,
        message: "No email provided",
        consentGiven: true,
        consentGivenAt: new Date(),
        consentVersion: "2026-12-v1",
        idempotencyKey: `${prefix}-e2`,
        requestFingerprint: "e".repeat(64),
      },
    });
    createdEnquiryIds.push(e1.id, e2.id);

    // 1. Dashboard: distinguish created period (today) vs scheduled event period (2027-06-01..2027-06-30)
    const periodToday = resolveDashboardPeriod(new URLSearchParams({ preset: "today" }));
    const dashToday = await dashboardRepository.getDashboardMetrics(periodToday);
    expect(dashToday.bookingsCreatedInPeriod.total).toBeGreaterThanOrEqual(3);
    expect(dashToday.operations.activeStaffCount).toBeGreaterThanOrEqual(1);
    expect(dashToday.operations.upcomingConfirmedEvents).toBeGreaterThanOrEqual(2);
    expect(dashToday.operations.upcomingEventsNeedingAssignment).toBeGreaterThanOrEqual(1);
    expect(dashToday.recentActivity.bookings[0].submittedAt).toBeDefined();

    const periodScheduledJune2027 = resolveDashboardPeriod(
      new URLSearchParams({ preset: "custom", from: "2027-06-01", to: "2027-06-30" }),
    );
    const dashJune = await dashboardRepository.getDashboardMetrics(periodScheduledJune2027);
    expect(dashJune.eventsScheduledInPeriod.total).toBeGreaterThanOrEqual(3);
    expect(dashJune.bookingsCreatedInPeriod.total).toBe(0);

    // 2. Customer list aggregation, non-merging on conflicting phones, enquiry-only customer, search, sort & pagination
    const listAll = await customerRepository.listForAdmin({
      q: prefix,
      sortBy: "bookingCount",
      sortOrder: "desc",
      page: 1,
      pageSize: 10,
    });
    expect(listAll.total).toBe(3); // phoneA, phoneB, phoneEnqOnly kept distinct!
    const custA = listAll.rows.find((r) => r.normalizedPhone === phoneA)!;
    const custB = listAll.rows.find((r) => r.normalizedPhone === phoneB)!;
    const custEnq = listAll.rows.find((r) => r.normalizedPhone === phoneEnqOnly)!;

    expect(Number(custA.totalBookings)).toBe(2);
    expect(Number(custA.totalEnquiries)).toBe(1);
    expect(custA.hasSharedEmailConflict).toBe(true);
    expect(Number(custB.totalBookings)).toBe(1);
    expect(custB.hasSharedEmailConflict).toBe(true);
    expect(Number(custEnq.totalBookings)).toBe(0);
    expect(Number(custEnq.totalEnquiries)).toBe(1);
    expect(custEnq.email).toBeNull();
    expect(custEnq.latestBookingStatus).toBeNull();

    // Filter by status = STAFF_ASSIGNED matches phoneA (b2 is latest on phoneA)
    const listAssigned = await customerRepository.listForAdmin({
      q: prefix,
      status: "STAFF_ASSIGNED",
      sortBy: "latestActivity",
      sortOrder: "desc",
      page: 1,
      pageSize: 10,
    });
    expect(listAssigned.rows.some((r) => r.normalizedPhone === phoneA)).toBe(true);
    expect(listAssigned.rows.some((r) => r.normalizedPhone === phoneB)).toBe(false);

    // 3. Customer detail includes bookings, statusHistory, assignments, enquiries, and never exposes private salary/commission
    const detailA = await customerAdminService.getCustomer(phoneA, logger);
    expect(detailA.totalBookings).toBe(2);
    expect(detailA.totalEnquiries).toBe(1);
    expect(detailA.sharedEmailPhonesCount).toBeGreaterThanOrEqual(1);
    const assignedList = detailA.assignmentsByBookingId[b2.id];
    expect(assignedList).toHaveLength(1);
    expect(assignedList[0]).not.toHaveProperty("internalSalaryInr");
    expect(assignedList[0]).not.toHaveProperty("commissionPercentOverride");
  });
});
