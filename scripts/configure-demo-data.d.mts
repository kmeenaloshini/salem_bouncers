import type { PrismaClient } from "@prisma/client";

export interface ConfigureCounts {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
}

export interface ConfigureReport {
  staff: ConfigureCounts;
  packages: ConfigureCounts;
}

export const DEMO_STAFF_CONFIG: Array<Record<string, unknown>>;
export const DEMO_PACKAGES_CONFIG: Array<Record<string, unknown>>;

export function configureDemoData(prisma: PrismaClient): Promise<ConfigureReport>;
