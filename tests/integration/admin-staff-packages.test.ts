import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { assertSafeTestDatabaseUrl, isExplicitIntegrationRun } from "../setup";

const testUrl = process.env.TEST_DATABASE_URL;
const shouldSkip = !testUrl && !isExplicitIntegrationRun();

describe.skipIf(shouldSkip)("admin staff & package management + catalog isolation (integration)", () => {
  let prisma: typeof import("@/server/db/prisma").prisma;
  let staffRepository: typeof import("@/server/modules/staff/staff.repository").staffRepository;
  let packageRepository: typeof import("@/server/modules/packages/package.repository").packageRepository;
  let bookingRepository: typeof import("@/server/modules/bookings/booking.repository").bookingRepository;

  const prefix = `stpkg${Date.now()}`;
  const createdServiceIds: string[] = [];
  const createdStaffIds: string[] = [];
  const createdPackageIds: string[] = [];
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    const safeUrl = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    process.env.DATABASE_URL = safeUrl;
    ({ prisma } = await import("@/server/db/prisma"));
    ({ staffRepository } = await import("@/server/modules/staff/staff.repository"));
    ({ packageRepository } = await import("@/server/modules/packages/package.repository"));
    ({ bookingRepository } = await import("@/server/modules/bookings/booking.repository"));
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdPackageIds.length > 0) {
      await prisma.servicePackage.deleteMany({ where: { id: { in: createdPackageIds } } });
    }
    if (createdStaffIds.length > 0) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdServiceIds.length > 0) {
      await prisma.service.deleteMany({ where: { id: { in: createdServiceIds } } });
    }
    await prisma.$disconnect();
  });

  it("manages staff, photos, packages with services & staff, catalog visibility, and snapshot preservation", async () => {
    const svc1 = await prisma.service.create({
      data: { slug: `${prefix}-vip`, name: "VIP Guard", icon: "⭐", description: "VIP", sortOrder: 1 },
    });
    const svc2 = await prisma.service.create({
      data: { slug: `${prefix}-event`, name: "Event Security", icon: "🛡️", description: "Event", sortOrder: 2 },
    });
    const inactiveSvc = await prisma.service.create({
      data: { slug: `${prefix}-off`, name: "Inactive Svc", icon: "🚫", description: "Off", isActive: false, sortOrder: 3 },
    });
    createdServiceIds.push(svc1.id, svc2.id, inactiveSvc.id);

    // 1. Create staff with private salary/commission and service associations
    const staff1 = await staffRepository.createForAdmin({
      displayName: `${prefix} Arjun`,
      code: `${prefix}-ST1`,
      serviceCategory: "VIP Guard",
      gender: "Male",
      heightCm: 185,
      weightKg: 88,
      experienceYears: 6,
      specialization: "Close Protection",
      languages: "Tamil, English",
      location: "Salem",
      description: "Senior VIP specialist",
      consultancyPriceInr: 4500,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 30000,
      commissionPercentOverride: 15,
      serviceIds: [svc1.id, svc2.id],
    });
    createdStaffIds.push(staff1.id);
    expect(staff1.services).toHaveLength(2);
    expect(staff1.internalSalaryInr).toBe(30000);

    const staff2 = await staffRepository.createForAdmin({
      displayName: `${prefix} Meera`,
      code: `${prefix}-ST2`,
      serviceCategory: "Event Security",
      gender: "Female",
      heightCm: 170,
      weightKg: 62,
      experienceYears: 4,
      specialization: "VIP Escort",
      languages: "Tamil",
      location: "Salem",
      description: "Female bouncer",
      consultancyPriceInr: 4000,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 24000,
      commissionPercentOverride: null,
      serviceIds: [svc2.id],
    });
    createdStaffIds.push(staff2.id);

    // 2. Upload and retrieve persistent photo
    const withPhoto = await staffRepository.savePhotoForAdmin(staff1.id, {
      mimeType: "image/png",
      data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]),
      sizeBytes: 12,
    });
    expect(withPhoto?.photoUrl).toMatch(/^\/api\/v1\/staff-photos\//);
    const photoId = withPhoto!.photoUrl!.split("/").pop()!;
    const loadedPhoto = await staffRepository.getPhotoById(photoId);
    expect(loadedPhoto?.mimeType).toBe("image/png");

    // 3. Edit staff
    const editedStaff1 = await staffRepository.updateForAdmin(staff1.id, {
      displayName: `${prefix} Arjun Updated`,
      code: `${prefix}-ST1`,
      serviceCategory: "VIP Guard",
      gender: "Male",
      heightCm: 186,
      weightKg: 88,
      experienceYears: 7,
      specialization: "Executive Protection",
      languages: "Tamil, English, Hindi",
      location: "Salem",
      description: "Updated bio",
      consultancyPriceInr: 5000,
      isAvailableForConsultancy: true,
      isActive: true,
      internalSalaryInr: 32000,
      commissionPercentOverride: 18,
      serviceIds: [svc1.id],
    });
    expect(editedStaff1?.displayName).toBe(`${prefix} Arjun Updated`);
    expect(editedStaff1?.services).toHaveLength(1);

    // 4. Create package with multiple services and multiple active staff
    const pkg = await packageRepository.createForAdmin({
      name: `${prefix} Platinum`,
      code: `${prefix}-PLAT`,
      description: "Platinum VIP package",
      priceInr: 25000,
      includedStaffCount: 2,
      durationLabel: "8 hours",
      conditions: "50% advance",
      isActive: true,
      sortOrder: 1,
      serviceIds: [svc1.id, svc2.id],
      staffIds: [staff1.id, staff2.id],
    });
    createdPackageIds.push(pkg.id);
    expect(pkg.includedServices).toHaveLength(2);
    expect(pkg.includedStaff).toHaveLength(2);

    // 5. Reject inactive service when creating package
    await expect(
      packageRepository.createForAdmin({
        name: `${prefix} Bad`,
        code: `${prefix}-BAD`,
        description: "Invalid",
        priceInr: 5000,
        includedStaffCount: 1,
        durationLabel: "4 hours",
        isActive: true,
        sortOrder: 2,
        serviceIds: [inactiveSvc.id],
        staffIds: [],
      }),
    ).rejects.toThrowError(AppError);

    // 6. Customer catalogue exposes public staff & package details without salary/commission
    const publicCatalog = await bookingRepository.getCatalog();
    const pubStaff = publicCatalog.staff.find((s) => s.id === staff1.id);
    expect(pubStaff).toBeDefined();
    expect(pubStaff?.consultancyPriceInr).toBe(5000);
    expect(pubStaff).not.toHaveProperty("internalSalaryInr");
    expect(pubStaff).not.toHaveProperty("commissionPercentOverride");

    const pubPkg = publicCatalog.packages.find((p) => p.id === pkg.id);
    expect(pubPkg?.includedServices).toHaveLength(2);
    expect(pubPkg?.includedStaff).toHaveLength(2);

    // 7. Create a booking and prepare an EXISTING_PACKAGE quotation snapshot
    const booking = await bookingRepository.create({
      bookingModel: "PACKAGE",
      fullName: `${prefix} Customer`,
      countryIso: "IN",
      countryCallingCode: "+91",
      mobileNumber: "9876543210",
      normalizedPhone: "+919876543210",
      email: `${prefix}@example.com`,
      eventType: "Wedding",
      eventDate: new Date("2027-02-01T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "8 hours",
      venue: "Salem Hall",
      staffCount: 2,
      notes: null,
      idempotencyKey: `${prefix}-idem`,
      requestFingerprint: "c".repeat(64),
      ipHash: null,
      userAgent: null,
      serviceSlugs: [svc1.slug],
      selectedStaffIds: [],
      selectedPackages: [{ packageId: pkg.id, quantity: 1 }],
    });
    createdBookingIds.push(booking.id);

    const quoted = await bookingRepository.updateQuotationForAdmin({
      id: booking.id,
      input: { mode: "EXISTING_PACKAGE", packageId: pkg.id },
    });
    expect(quoted?.quotationSnapshot).toMatchObject({
      mode: "EXISTING_PACKAGE",
      packageName: `${prefix} Platinum`,
      quotedAmountInr: 25000,
    });

    // 8. Deactivate staff2 & edit/deactivate package -> existing booking snapshot stays intact, deactivated items leave public catalog
    await staffRepository.setActiveForAdmin(staff2.id, false);
    await packageRepository.updateForAdmin(pkg.id, {
      name: `${prefix} Platinum Edited`,
      code: `${prefix}-PLAT`,
      description: "Edited desc",
      priceInr: 35000,
      includedStaffCount: 3,
      durationLabel: "10 hours",
      conditions: "100% advance",
      isActive: false,
      sortOrder: 1,
      serviceIds: [svc1.id],
      staffIds: [staff1.id],
    });

    const catalogAfter = await bookingRepository.getCatalog();
    expect(catalogAfter.staff.some((s) => s.id === staff2.id)).toBe(false);
    expect(catalogAfter.packages.some((p) => p.id === pkg.id)).toBe(false);

    // Assigning deactivated staff2 to a package must be rejected
    await expect(
      packageRepository.updateForAdmin(pkg.id, {
        name: `${prefix} Platinum Edited`,
        code: `${prefix}-PLAT`,
        description: "Edited desc",
        priceInr: 35000,
        includedStaffCount: 3,
        durationLabel: "10 hours",
        conditions: "100% advance",
        isActive: true,
        sortOrder: 1,
        serviceIds: [svc1.id],
        staffIds: [staff2.id],
      }),
    ).rejects.toThrowError(AppError);

    const preservedBooking = await bookingRepository.findByIdForAdmin(booking.id);
    expect(preservedBooking?.quotationSnapshot).toMatchObject({
      packageName: `${prefix} Platinum`,
      quotedAmountInr: 25000,
    });
  });
});
