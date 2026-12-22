import type { PrismaClient } from "@prisma/client";

export interface SeedCounts {
  created: number;
  skipped: number;
}

export interface SeedSummary {
  services: SeedCounts;
  staff: SeedCounts;
  packages: SeedCounts;
}

export const SEED_SERVICES: Array<{
  slug: string;
  name: string;
  icon: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}>;

export const SEED_DEMO_STAFF: Array<{
  code: string;
  displayName: string;
  serviceCategory: string;
  gender: string;
  heightCm: number;
  weightKg: null;
  experienceYears: number;
  specialization: null;
  languages: null;
  location: null;
  description: string;
  consultancyPriceInr: null;
  isAvailableForConsultancy: boolean;
  isActive: boolean;
  serviceSlugs: string[];
}>;

export const SEED_DEMO_PACKAGES: Array<{
  code: string;
  name: string;
  description: string;
  priceInr: number;
  includedStaffCount: number;
  durationLabel: string;
  conditions: string;
  isActive: boolean;
  sortOrder: number;
  serviceSlugs: string[];
  staffCodes: string[];
}>;

export function seedInitialData(prisma: PrismaClient): Promise<SeedSummary>;
