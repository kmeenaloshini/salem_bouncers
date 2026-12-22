import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";

const mocks = vi.hoisted(() => ({
  tx: {
    application: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    staff: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    staffProfile: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  },
  prisma: {
    $transaction: vi.fn(),
    staffProfile: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    service: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("@/server/db", () => ({
  prisma: mocks.prisma,
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: mocks.prisma,
}));

import { acceptApplication, rejectApplication } from "@/server/services/applicationService";
import { staffRepository } from "@/server/modules/staff/staff.repository";
import { staffAdminService } from "@/server/modules/staff/staff.admin.service";

const APP_ID = "550e8400-e29b-41d4-a716-446655440010";
const ADMIN_ID = "550e8400-e29b-41d4-a716-446655440099";

function makePendingApp(overrides: Record<string, unknown> = {}) {
  return {
    id: APP_ID,
    applicationNo: 5,
    fullName: "Arjun Kumar",
    gender: "MALE" as const,
    mobileNumber: "9876543210",
    email: "arjun@example.com",
    age: 28,
    address: "12 Private Street, Salem",
    preferredCategory: "Celebrity & VIP Bouncer",
    experience: "3–5 years",
    experienceYears: 3,
    heightCm: 182,
    weightKg: null,
    additionalDetails: "Trained in close protection.",
    status: "PENDING" as const,
    reviewedAt: null,
    reviewedById: null,
    createdAt: new Date("2026-12-18T00:00:00Z"),
    updatedAt: new Date("2026-12-18T00:00:00Z"),
    photos: [],
    staff: null,
    staffProfile: null,
    ...overrides,
  };
}

describe("Hire Application → StaffProfile integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") {
        return arg(mocks.tx);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    });
  });

  it("creates an inactive, non-consultancy draft StaffProfile on approval without fabricating missing fields", async () => {
    const pendingApp = makePendingApp();
    mocks.tx.application.findUnique.mockResolvedValue(pendingApp);
    mocks.tx.staff.findFirst.mockResolvedValue(null);
    mocks.tx.staffProfile.findFirst.mockResolvedValue(null);
    mocks.tx.application.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.staff.create.mockResolvedValue({
      id: "staff-1",
      applicationId: APP_ID,
      fullName: pendingApp.fullName,
      gender: pendingApp.gender,
      mobileNumber: pendingApp.mobileNumber,
      email: pendingApp.email,
      category: pendingApp.preferredCategory,
      experience: pendingApp.experience,
      experienceYears: pendingApp.experienceYears,
      heightCm: pendingApp.heightCm,
      weightKg: null,
      address: pendingApp.address,
      dailyRate: null,
      status: "ACTIVE",
      joinedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      application: pendingApp,
    });
    mocks.tx.staffProfile.create.mockResolvedValue({ id: "profile-1" });
    mocks.tx.application.findUniqueOrThrow.mockResolvedValue({
      ...pendingApp,
      status: "ACCEPTED",
      staff: { id: "staff-1" },
    });

    const result = await acceptApplication(APP_ID, ADMIN_ID);

    expect(result.staffProfileId).toBe("profile-1");
    expect(mocks.tx.staffProfile.create).toHaveBeenCalledTimes(1);
    const createdData = mocks.tx.staffProfile.create.mock.calls[0][0].data;
    expect(createdData).toMatchObject({
      applicationId: APP_ID,
      displayName: "Arjun Kumar",
      serviceCategory: "Celebrity & VIP Bouncer",
      gender: "Male",
      heightCm: 182,
      weightKg: null,
      experienceYears: 3,
      specialization: null,
      languages: null,
      location: null,
      mobileNumber: "9876543210",
      email: "arjun@example.com",
      consultancyPriceInr: null,
      isAvailableForConsultancy: false,
      isActive: false,
    });
  });

  it("prevents duplicate StaffProfile on repeated approval", async () => {
    mocks.tx.application.findUnique.mockResolvedValue(
      makePendingApp({ status: "ACCEPTED", staffProfile: { id: "profile-1" } }),
    );

    await expect(acceptApplication(APP_ID, ADMIN_ID)).rejects.toMatchObject({
      status: 409,
    });
    expect(mocks.tx.staffProfile.create).not.toHaveBeenCalled();
  });

  it("prevents duplicate StaffProfile on concurrent approval race", async () => {
    mocks.tx.application.findUnique.mockResolvedValue(makePendingApp());
    mocks.tx.staff.findFirst.mockResolvedValue(null);
    mocks.tx.staffProfile.findFirst.mockResolvedValue(null);
    mocks.tx.application.updateMany.mockResolvedValue({ count: 0 });

    await expect(acceptApplication(APP_ID, ADMIN_ID)).rejects.toMatchObject({
      status: 409,
    });
    expect(mocks.tx.staffProfile.create).not.toHaveBeenCalled();
  });

  it("prevents duplicate creation when a matching StaffProfile already exists by mobile/email", async () => {
    mocks.tx.application.findUnique.mockResolvedValue(makePendingApp());
    mocks.tx.staff.findFirst.mockResolvedValue(null);
    mocks.tx.staffProfile.findFirst.mockResolvedValue({ id: "existing-profile" });

    await expect(acceptApplication(APP_ID, ADMIN_ID)).rejects.toMatchObject({
      status: 409,
    });
    expect(mocks.tx.staffProfile.create).not.toHaveBeenCalled();
  });

  it("rejectApplication updates status to REJECTED and creates no Staff or StaffProfile", async () => {
    const pendingApp = makePendingApp();
    mocks.tx.application.findUnique.mockResolvedValue(pendingApp);
    mocks.tx.application.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.application.findUniqueOrThrow.mockResolvedValue({
      ...pendingApp,
      status: "REJECTED",
    });

    const result = await rejectApplication(APP_ID, ADMIN_ID);

    expect(result.application.status).toBe("REJECTED");
    expect(mocks.tx.staff.create).not.toHaveBeenCalled();
    expect(mocks.tx.staffProfile.create).not.toHaveBeenCalled();
  });

  it("prevents activating an incomplete hire-created StaffProfile until required fields are filled", async () => {
    mocks.prisma.staffProfile.findUnique.mockResolvedValue({
      id: "profile-1",
      weightKg: null,
      specialization: null,
      languages: null,
      location: null,
    });

    await expect(staffRepository.setActiveForAdmin("profile-1", true)).rejects.toBeInstanceOf(AppError);
    expect(mocks.prisma.staffProfile.update).not.toHaveBeenCalled();

    mocks.prisma.staffProfile.findUnique.mockResolvedValue({
      id: "profile-1",
      weightKg: 82,
      specialization: "Close protection",
      languages: "Tamil, English",
      location: "Salem",
    });
    mocks.prisma.staffProfile.update.mockResolvedValue({ id: "profile-1", isActive: true });

    const updated = await staffRepository.setActiveForAdmin("profile-1", true);
    expect(updated).toMatchObject({ id: "profile-1", isActive: true });
  });

  it("exposes applicationId and applicationRef in staffAdminService.listStaff", async () => {
    mocks.prisma.staffProfile.findMany.mockResolvedValue([
      {
        id: "profile-1",
        applicationId: APP_ID,
        application: { applicationNo: 5 },
        code: "SB-ARJUN-123456",
        displayName: "Arjun Kumar",
        photoUrl: null,
        serviceCategory: "Celebrity & VIP Bouncer",
        gender: "Male",
        heightCm: 182,
        weightKg: null,
        experienceYears: 3,
        specialization: null,
        languages: null,
        location: null,
        description: null,
        consultancyPriceInr: null,
        isAvailableForConsultancy: false,
        isActive: false,
        internalSalaryInr: null,
        commissionPercentOverride: null,
        services: [],
        bookingSelections: [],
        _count: { bookingSelections: 0 },
        createdAt: new Date("2026-12-18T00:00:00Z"),
        updatedAt: new Date("2026-12-18T00:00:00Z"),
      },
    ]);
    mocks.prisma.service.findMany.mockResolvedValue([]);

    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), child: vi.fn() };
    const result = await staffAdminService.listStaff(log as never);

    expect(result.items[0].applicationId).toBe(APP_ID);
    expect(result.items[0].applicationRef).toBe("SB-APP-1005");
    expect(result.items[0].isActive).toBe(false);
    expect(result.items[0].isAvailableForConsultancy).toBe(false);
  });
});
