/**
 * Production-safe, insert-only initial catalogue provisioning for Salem Bouncers.
 *
 * Usage:
 *   npm run db:seed:initial
 *
 * Guarantees:
 *  - Compatible with Node >= 20.0.0 (plain ESM, zero extra dependencies).
 *  - Never modifies or reactivates existing Service, StaffProfile, or ServicePackage rows.
 *  - Never modifies existing admin accounts or the Virat StaffProfile record.
 *  - Never restores relationships removed by an admin.
 *  - Creates parent + initial relationships atomically inside prisma.$transaction.
 *  - Handles concurrent execution safely (swallowing only expected P2002 on stable key).
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";

export const SEED_SERVICES = [
  {
    slug: "celebrity-vip-bouncers",
    name: "Celebrity & VIP Bouncers",
    icon: "⭐",
    description: "Close protection and crowd control for high-profile guests and appearances.",
    sortOrder: 1,
    isActive: true,
  },
  {
    slug: "wedding-events",
    name: "Wedding Events",
    icon: "💍",
    description: "Complete wedding event management with trained, well-presented staff.",
    sortOrder: 2,
    isActive: true,
  },
  {
    slug: "stage-decoration",
    name: "Stage Decoration",
    icon: "🎭",
    description: "Custom stage, entrance and backdrop designs for every occasion.",
    sortOrder: 3,
    isActive: true,
  },
  {
    slug: "welcome-girls",
    name: "Welcome Girls",
    icon: "💐",
    description: "Courteous hosts to greet and guide your guests.",
    sortOrder: 4,
    isActive: true,
  },
  {
    slug: "lady-bouncers",
    name: "Lady Bouncers",
    icon: "🛡️",
    description: "Female security staff for women-focused events and venues.",
    sortOrder: 5,
    isActive: true,
  },
  {
    slug: "pso",
    name: "PSO",
    icon: "🎖️",
    description: "Personal security officers for individuals and families.",
    sortOrder: 6,
    isActive: true,
  },
];

export const SEED_DEMO_STAFF = [
  {
    code: "DEMO-STAFF-01",
    displayName: "Demo Staff 01",
    serviceCategory: "Celebrity & VIP Bouncers",
    gender: "Male",
    heightCm: 175,
    weightKg: null,
    experienceYears: 0,
    specialization: null,
    languages: null,
    location: null,
    description: "Demonstration staff profile — complete details before activating.",
    consultancyPriceInr: null,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["celebrity-vip-bouncers"],
  },
  {
    code: "DEMO-STAFF-02",
    displayName: "Demo Staff 02",
    serviceCategory: "Wedding Events",
    gender: "Male",
    heightCm: 175,
    weightKg: null,
    experienceYears: 0,
    specialization: null,
    languages: null,
    location: null,
    description: "Demonstration staff profile — complete details before activating.",
    consultancyPriceInr: null,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["wedding-events"],
  },
  {
    code: "DEMO-STAFF-03",
    displayName: "Demo Staff 03",
    serviceCategory: "Lady Bouncers",
    gender: "Female",
    heightCm: 165,
    weightKg: null,
    experienceYears: 0,
    specialization: null,
    languages: null,
    location: null,
    description: "Demonstration staff profile — complete details before activating.",
    consultancyPriceInr: null,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["lady-bouncers"],
  },
  {
    code: "DEMO-STAFF-04",
    displayName: "Demo Staff 04",
    serviceCategory: "Welcome Girls",
    gender: "Female",
    heightCm: 165,
    weightKg: null,
    experienceYears: 0,
    specialization: null,
    languages: null,
    location: null,
    description: "Demonstration staff profile — complete details before activating.",
    consultancyPriceInr: null,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["welcome-girls"],
  },
  {
    code: "DEMO-STAFF-05",
    displayName: "Demo Staff 05",
    serviceCategory: "PSO",
    gender: "Male",
    heightCm: 175,
    weightKg: null,
    experienceYears: 0,
    specialization: null,
    languages: null,
    location: null,
    description: "Demonstration staff profile — complete details before activating.",
    consultancyPriceInr: null,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["pso"],
  },
];

export const SEED_DEMO_PACKAGES = [
  {
    code: "PKG-BASIC",
    name: "Basic",
    description: "Demonstration package configured for 1 staff member.",
    priceInr: 4000,
    includedStaffCount: 1,
    durationLabel: "Standard event shift",
    conditions: "Sample demonstration package — confirm pricing and staff before activating.",
    isActive: true,
    sortOrder: 1,
    serviceSlugs: ["celebrity-vip-bouncers"],
    staffCodes: ["DEMO-STAFF-01"],
  },
  {
    code: "PKG-SILVER",
    name: "Silver",
    description: "Demonstration package configured for 2 staff members.",
    priceInr: 8000,
    includedStaffCount: 2,
    durationLabel: "Standard event shift",
    conditions: "Sample demonstration package — confirm pricing and staff before activating.",
    isActive: true,
    sortOrder: 2,
    serviceSlugs: ["celebrity-vip-bouncers", "wedding-events"],
    staffCodes: ["DEMO-STAFF-01", "DEMO-STAFF-02"],
  },
  {
    code: "PKG-GOLD",
    name: "Gold",
    description: "Demonstration package configured for 3 staff members.",
    priceInr: 12000,
    includedStaffCount: 3,
    durationLabel: "Standard event shift",
    conditions: "Sample demonstration package — confirm pricing and staff before activating.",
    isActive: true,
    sortOrder: 3,
    serviceSlugs: ["celebrity-vip-bouncers", "wedding-events", "lady-bouncers"],
    staffCodes: ["DEMO-STAFF-01", "DEMO-STAFF-02", "DEMO-STAFF-03"],
  },
  {
    code: "PKG-PLATINUM",
    name: "Platinum",
    description: "Demonstration package configured for 5 staff members.",
    priceInr: 25000,
    includedStaffCount: 5,
    durationLabel: "Standard event shift",
    conditions: "Sample demonstration package — confirm pricing and staff before activating.",
    isActive: true,
    sortOrder: 4,
    serviceSlugs: ["celebrity-vip-bouncers", "wedding-events", "lady-bouncers", "welcome-girls"],
    staffCodes: [
      "DEMO-STAFF-01",
      "DEMO-STAFF-02",
      "DEMO-STAFF-03",
      "DEMO-STAFF-04",
      "DEMO-STAFF-05",
    ],
  },
  {
    code: "PKG-PREMIUM",
    name: "Premium",
    description: "Demonstration package configured for 6 staff members (5 pre-linked, 1 slot open).",
    priceInr: 35000,
    includedStaffCount: 6,
    durationLabel: "Standard event shift",
    conditions: "Sample demonstration package — assign 1 additional active staff member before activating.",
    isActive: true,
    sortOrder: 5,
    serviceSlugs: [
      "celebrity-vip-bouncers",
      "wedding-events",
      "stage-decoration",
      "welcome-girls",
      "lady-bouncers",
      "pso",
    ],
    staffCodes: [
      "DEMO-STAFF-01",
      "DEMO-STAFF-02",
      "DEMO-STAFF-03",
      "DEMO-STAFF-04",
      "DEMO-STAFF-05",
    ],
  },
];

function isExpectedUniqueRace(error, keyField) {
  if (!error || typeof error !== "object" || error.code !== "P2002") {
    return false;
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes(keyField);
  }
  if (typeof target === "string") {
    return target.toLowerCase().includes(keyField.toLowerCase());
  }
  return false;
}

function loadEnvIfAvailable(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

export async function seedInitialData(prisma) {
  const summary = {
    services: { created: 0, skipped: 0 },
    staff: { created: 0, skipped: 0 },
    packages: { created: 0, skipped: 0 },
  };

  const serviceIdBySlug = new Map();
  for (const svc of SEED_SERVICES) {
    let row = null;
    try {
      row = await prisma.$transaction(async (tx) => {
        const existing = await tx.service.findUnique({
          where: { slug: svc.slug },
          select: { id: true },
        });
        if (existing) {
          summary.services.skipped += 1;
          return existing;
        }
        const created = await tx.service.create({
          data: svc,
          select: { id: true },
        });
        summary.services.created += 1;
        return created;
      });
    } catch (error) {
      if (!isExpectedUniqueRace(error, "slug")) throw error;
      row = await prisma.service.findUniqueOrThrow({
        where: { slug: svc.slug },
        select: { id: true },
      });
      summary.services.skipped += 1;
    }
    serviceIdBySlug.set(svc.slug, row.id);
  }

  const staffIdByCode = new Map();
  for (const st of SEED_DEMO_STAFF) {
    const { serviceSlugs, ...staffData } = st;
    const serviceIds = serviceSlugs
      .map((slug) => serviceIdBySlug.get(slug))
      .filter((id) => Boolean(id));

    let row = null;
    try {
      row = await prisma.$transaction(async (tx) => {
        const existing = await tx.staffProfile.findUnique({
          where: { code: staffData.code },
          select: { id: true },
        });
        if (existing) {
          summary.staff.skipped += 1;
          return existing;
        }
        const created = await tx.staffProfile.create({
          data: {
            ...staffData,
            ...(serviceIds.length > 0
              ? { services: { create: serviceIds.map((serviceId) => ({ serviceId })) } }
              : {}),
          },
          select: { id: true },
        });
        summary.staff.created += 1;
        return created;
      });
    } catch (error) {
      if (!isExpectedUniqueRace(error, "code")) throw error;
      row = await prisma.staffProfile.findUniqueOrThrow({
        where: { code: staffData.code },
        select: { id: true },
      });
      summary.staff.skipped += 1;
    }
    staffIdByCode.set(staffData.code, row.id);
  }

  for (const pkg of SEED_DEMO_PACKAGES) {
    const { serviceSlugs, staffCodes, ...pkgData } = pkg;
    const serviceIds = serviceSlugs
      .map((slug) => serviceIdBySlug.get(slug))
      .filter((id) => Boolean(id));
    const staffIds = staffCodes
      .map((code) => staffIdByCode.get(code))
      .filter((id) => Boolean(id));

    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.servicePackage.findUnique({
          where: { code: pkgData.code },
          select: { id: true },
        });
        if (existing) {
          summary.packages.skipped += 1;
          return;
        }
        await tx.servicePackage.create({
          data: {
            ...pkgData,
            ...(serviceIds.length > 0
              ? {
                  includedServices: {
                    create: serviceIds.map((serviceId) => ({ serviceId })),
                  },
                }
              : {}),
            ...(staffIds.length > 0
              ? {
                  includedStaff: {
                    create: staffIds.map((staffProfileId) => ({ staffProfileId })),
                  },
                }
              : {}),
          },
          select: { id: true },
        });
        summary.packages.created += 1;
      });
    } catch (error) {
      if (!isExpectedUniqueRace(error, "code")) throw error;
      summary.packages.skipped += 1;
    }
  }

  return summary;
}

async function main() {
  loadEnvIfAvailable(".env");
  loadEnvIfAvailable(".env.local");

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Configure .env before running initial data provisioning.");
  }

  const prisma = new PrismaClient({ errorFormat: "minimal", log: [] });
  try {
    const summary = await seedInitialData(prisma);
    console.log("Initial catalogue provisioning complete:", JSON.stringify(summary));
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  main().catch((err) => {
    const message = err instanceof Error ? err.message : "Initial data provisioning failed.";
    console.error(`Provisioning error: ${message}`);
    process.exit(1);
  });
}
