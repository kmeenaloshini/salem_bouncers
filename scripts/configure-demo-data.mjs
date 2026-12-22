/**
 * Controlled, repeatable configuration script for the 5 demonstration Consultancy Bouncers
 * (DEMO-STAFF-01..05) and 5 demonstration Packages (PKG-BASIC..PKG-PREMIUM).
 *
 * Usage:
 *   npm run db:configure:demo
 *
 * Safety guarantees:
 *  - Targets ONLY the 5 DEMO-STAFF-* codes and 5 PKG-* codes.
 *  - Never touches "Virat" (SB-VIRAT-12CEEB), admin accounts, or Service rows.
 *  - Skips any record that has already been activated or edited by an admin
 *    (isActive === true, isAvailableForConsultancy === true, or updatedAt !== createdAt
 *    unless all fields still match the exact unactivated demo configuration from a prior run).
 *  - Configures all 5 demo records as active (isActive: true, isAvailableForConsultancy: true)
 *    when unedited by an admin, preserving all other fields and associations when activating
 *    previously configured demo records.
 *  - Does not create a 6th staff record for PKG-PREMIUM.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";

export const DEMO_STAFF_CONFIG = [
  {
    code: "DEMO-STAFF-01",
    displayName: "Demo Bouncer 01",
    serviceCategory: "Celebrity & VIP Bouncers",
    gender: "Male",
    heightCm: 183,
    weightKg: 86,
    experienceYears: 5,
    specialization: "Demo VIP Close Protection",
    languages: "Tamil, English",
    location: "Salem, Tamil Nadu",
    description: "Fictional demonstration profile for Celebrity & VIP Bouncers.",
    consultancyPriceInr: 2000,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["celebrity-vip-bouncers"],
  },
  {
    code: "DEMO-STAFF-02",
    displayName: "Demo Bouncer 02",
    serviceCategory: "Wedding Events",
    gender: "Male",
    heightCm: 180,
    weightKg: 82,
    experienceYears: 4,
    specialization: "Demo Wedding Crowd Management",
    languages: "Tamil, English",
    location: "Salem, Tamil Nadu",
    description: "Fictional demonstration profile for Wedding Events security.",
    consultancyPriceInr: 1800,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["wedding-events"],
  },
  {
    code: "DEMO-STAFF-03",
    displayName: "Demo Bouncer 03",
    serviceCategory: "Lady Bouncers",
    gender: "Female",
    heightCm: 168,
    weightKg: 62,
    experienceYears: 3,
    specialization: "Demo Women-Event Security",
    languages: "Tamil, English",
    location: "Salem, Tamil Nadu",
    description: "Fictional demonstration profile for Lady Bouncers.",
    consultancyPriceInr: 1800,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["lady-bouncers"],
  },
  {
    code: "DEMO-STAFF-04",
    displayName: "Demo Bouncer 04",
    serviceCategory: "Welcome Girls",
    gender: "Female",
    heightCm: 165,
    weightKg: 56,
    experienceYears: 2,
    specialization: "Demo Guest Reception & Hosting",
    languages: "Tamil, English",
    location: "Salem, Tamil Nadu",
    description: "Fictional demonstration profile for Welcome Girls.",
    consultancyPriceInr: 1500,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["welcome-girls"],
  },
  {
    code: "DEMO-STAFF-05",
    displayName: "Demo Bouncer 05",
    serviceCategory: "PSO",
    gender: "Male",
    heightCm: 181,
    weightKg: 84,
    experienceYears: 6,
    specialization: "Demo Personal Security Officer",
    languages: "Tamil, English, Hindi",
    location: "Salem, Tamil Nadu",
    description: "Fictional demonstration profile for Personal Security Officer (PSO).",
    consultancyPriceInr: 2500,
    isAvailableForConsultancy: true,
    isActive: true,
    serviceSlugs: ["pso"],
  },
];

export const DEMO_PACKAGES_CONFIG = [
  {
    code: "PKG-BASIC",
    name: "Basic",
    description: "Sample demonstration package for 1 bouncer.",
    priceInr: 4000,
    includedStaffCount: 1,
    durationLabel: "Sample shift (up to 4 hours)",
    conditions: "Sample demonstration terms — verify final pricing and staff before publishing.",
    isActive: true,
    sortOrder: 1,
    serviceSlugs: ["celebrity-vip-bouncers"],
    staffCodes: ["DEMO-STAFF-01"],
  },
  {
    code: "PKG-SILVER",
    name: "Silver",
    description: "Sample demonstration package for 2 bouncers.",
    priceInr: 8000,
    includedStaffCount: 2,
    durationLabel: "Sample shift (up to 6 hours)",
    conditions: "Sample demonstration terms — verify final pricing and staff before publishing.",
    isActive: true,
    sortOrder: 2,
    serviceSlugs: ["celebrity-vip-bouncers", "wedding-events"],
    staffCodes: ["DEMO-STAFF-01", "DEMO-STAFF-02"],
  },
  {
    code: "PKG-GOLD",
    name: "Gold",
    description: "Sample demonstration package for 3 bouncers.",
    priceInr: 12000,
    includedStaffCount: 3,
    durationLabel: "Sample shift (up to 6 hours)",
    conditions: "Sample demonstration terms — verify final pricing and staff before publishing.",
    isActive: true,
    sortOrder: 3,
    serviceSlugs: ["celebrity-vip-bouncers", "wedding-events", "lady-bouncers"],
    staffCodes: ["DEMO-STAFF-01", "DEMO-STAFF-02", "DEMO-STAFF-03"],
  },
  {
    code: "PKG-PLATINUM",
    name: "Platinum",
    description: "Sample demonstration package for 5 bouncers.",
    priceInr: 25000,
    includedStaffCount: 5,
    durationLabel: "Sample full-day shift (up to 8 hours)",
    conditions: "Sample demonstration terms — verify final pricing and staff before publishing.",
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
    description: "Sample demonstration package for 6 bouncers (5 demo staff pre-linked, 1 slot open).",
    priceInr: 35000,
    includedStaffCount: 6,
    durationLabel: "Sample full-day shift (up to 10 hours)",
    conditions:
      "Sample demonstration terms — assign 1 additional active staff member before activating.",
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

function matchesPreviousDemoStaffConfig(existing, data) {
  return (
    existing.displayName === data.displayName &&
    existing.serviceCategory === data.serviceCategory &&
    existing.gender === data.gender &&
    existing.heightCm === data.heightCm &&
    existing.weightKg === data.weightKg &&
    existing.experienceYears === data.experienceYears &&
    existing.specialization === data.specialization &&
    existing.languages === data.languages &&
    existing.location === data.location &&
    existing.description === data.description &&
    existing.consultancyPriceInr === data.consultancyPriceInr &&
    (existing.photoUrl ?? null) === null &&
    (existing.mobileNumber ?? null) === null &&
    (existing.email ?? null) === null &&
    (existing.internalSalaryInr ?? null) === null &&
    (existing.commissionPercentOverride ?? null) === null
  );
}

function getStaffUpdateMode(existing, data) {
  if (existing.isActive && existing.isAvailableForConsultancy) return "skip";
  if (!String(existing.displayName ?? "").startsWith("Demo ")) return "skip";

  const hasTimestampDiff =
    existing.createdAt instanceof Date &&
    existing.updatedAt instanceof Date &&
    existing.updatedAt.getTime() !== existing.createdAt.getTime();

  if (!hasTimestampDiff && !existing.isActive && !existing.isAvailableForConsultancy) return "full";
  return matchesPreviousDemoStaffConfig(existing, data) ? "activate_only" : "skip";
}

function matchesPreviousDemoPackageConfig(existing, data) {
  return (
    existing.name === data.name &&
    existing.description === data.description &&
    existing.priceInr === data.priceInr &&
    existing.includedStaffCount === data.includedStaffCount &&
    existing.durationLabel === data.durationLabel &&
    existing.conditions === data.conditions &&
    existing.sortOrder === data.sortOrder
  );
}

function getPackageUpdateMode(existing, data) {
  if (existing.isActive) return "skip";

  const hasTimestampDiff =
    existing.createdAt instanceof Date &&
    existing.updatedAt instanceof Date &&
    existing.updatedAt.getTime() !== existing.createdAt.getTime();

  if (!hasTimestampDiff) return "full";
  return matchesPreviousDemoPackageConfig(existing, data) ? "activate_only" : "skip";
}

function loadEnvIfAvailable(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

export async function configureDemoData(prisma) {
  const report = {
    staff: { created: 0, updated: 0, skipped: 0, failed: 0 },
    packages: { created: 0, updated: 0, skipped: 0, failed: 0 },
  };

  const services = await prisma.service.findMany({
    select: { id: true, slug: true },
  });
  const serviceIdBySlug = new Map(services.map((s) => [s.slug, s.id]));

  const staffIdByCode = new Map();

  for (const cfg of DEMO_STAFF_CONFIG) {
    const { serviceSlugs, ...data } = cfg;
    const serviceIds = serviceSlugs
      .map((slug) => serviceIdBySlug.get(slug))
      .filter((id) => Boolean(id));

    try {
      const row = await prisma.$transaction(async (tx) => {
        const existing = await tx.staffProfile.findUnique({
          where: { code: data.code },
          select: {
            id: true,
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
            mobileNumber: true,
            email: true,
            consultancyPriceInr: true,
            isActive: true,
            isAvailableForConsultancy: true,
            internalSalaryInr: true,
            commissionPercentOverride: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        if (!existing) {
          const created = await tx.staffProfile.create({
            data: {
              ...data,
              ...(serviceIds.length > 0
                ? { services: { create: serviceIds.map((serviceId) => ({ serviceId })) } }
                : {}),
            },
            select: { id: true },
          });
          report.staff.created += 1;
          return created;
        }

        const mode = getStaffUpdateMode(existing, data);
        if (mode === "skip") {
          report.staff.skipped += 1;
          return { id: existing.id };
        }

        await tx.staffProfile.update({
          where: { id: existing.id },
          data:
            mode === "activate_only"
              ? {
                  isAvailableForConsultancy: data.isAvailableForConsultancy,
                  isActive: data.isActive,
                }
              : {
                  displayName: data.displayName,
                  serviceCategory: data.serviceCategory,
                  gender: data.gender,
                  heightCm: data.heightCm,
                  weightKg: data.weightKg,
                  experienceYears: data.experienceYears,
                  specialization: data.specialization,
                  languages: data.languages,
                  location: data.location,
                  description: data.description,
                  consultancyPriceInr: data.consultancyPriceInr,
                  isAvailableForConsultancy: data.isAvailableForConsultancy,
                  isActive: data.isActive,
                },
          select: { id: true },
        });
        report.staff.updated += 1;
        return { id: existing.id };
      });
      staffIdByCode.set(data.code, row.id);
    } catch (error) {
      report.staff.failed += 1;
      console.error(`Failed configuring ${data.code}:`, error instanceof Error ? error.message : error);
    }
  }

  for (const cfg of DEMO_PACKAGES_CONFIG) {
    const { serviceSlugs, staffCodes, ...data } = cfg;
    const serviceIds = serviceSlugs
      .map((slug) => serviceIdBySlug.get(slug))
      .filter((id) => Boolean(id));
    const staffIds = staffCodes
      .map((code) => staffIdByCode.get(code))
      .filter((id) => Boolean(id));

    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.servicePackage.findUnique({
          where: { code: data.code },
          select: {
            id: true,
            name: true,
            description: true,
            priceInr: true,
            includedStaffCount: true,
            durationLabel: true,
            conditions: true,
            sortOrder: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        if (!existing) {
          await tx.servicePackage.create({
            data: {
              ...data,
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
          report.packages.created += 1;
          return;
        }

        const mode = getPackageUpdateMode(existing, data);
        if (mode === "skip") {
          report.packages.skipped += 1;
          return;
        }

        await tx.servicePackage.update({
          where: { id: existing.id },
          data:
            mode === "activate_only"
              ? { isActive: data.isActive }
              : {
                  name: data.name,
                  description: data.description,
                  priceInr: data.priceInr,
                  includedStaffCount: data.includedStaffCount,
                  durationLabel: data.durationLabel,
                  conditions: data.conditions,
                  sortOrder: data.sortOrder,
                  isActive: data.isActive,
                },
          select: { id: true },
        });
        report.packages.updated += 1;
      });
    } catch (error) {
      report.packages.failed += 1;
      console.error(`Failed configuring ${data.code}:`, error instanceof Error ? error.message : error);
    }
  }

  return report;
}

async function main() {
  loadEnvIfAvailable(".env");
  loadEnvIfAvailable(".env.local");

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Configure .env before configuring demo data.");
  }

  const prisma = new PrismaClient({ errorFormat: "minimal", log: [] });
  try {
    const report = await configureDemoData(prisma);
    console.log("Demo business data configuration complete:", JSON.stringify(report));
    if (report.staff.failed > 0 || report.packages.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  main().catch((err) => {
    const message = err instanceof Error ? err.message : "Demo data configuration failed.";
    console.error(`Configuration error: ${message}`);
    process.exit(1);
  });
}
