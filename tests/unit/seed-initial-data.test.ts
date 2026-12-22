import { describe, expect, it, vi } from "vitest";
import {
  SEED_DEMO_PACKAGES,
  SEED_DEMO_STAFF,
  SEED_SERVICES,
  seedInitialData,
} from "../../scripts/seed-initial-data.mjs";

function createInMemoryPrisma(initial?: {
  services?: Array<Record<string, unknown>>;
  staff?: Array<Record<string, unknown>>;
  packages?: Array<Record<string, unknown>>;
}) {
  let seq = 1;
  const services = new Map<string, Record<string, unknown>>(
    (initial?.services ?? []).map((s) => [String(s.slug), { ...s }]),
  );
  const staff = new Map<string, Record<string, unknown>>(
    (initial?.staff ?? []).map((st) => [String(st.code), { ...st }]),
  );
  const packages = new Map<string, Record<string, unknown>>(
    (initial?.packages ?? []).map((p) => [String(p.code), { ...p }]),
  );

  const txClient = {
    service: {
      findUnique: vi.fn(async ({ where }: { where: { slug: string } }) => {
        const row = services.get(where.slug);
        return row ? { id: row.id } : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { slug: string } }) => {
        const row = services.get(where.slug);
        if (!row) throw new Error(`Service not found: ${where.slug}`);
        return { id: row.id };
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const slug = String(data.slug);
        if (services.has(slug)) {
          throw { code: "P2002", meta: { target: ["slug"] } };
        }
        const row = { id: `svc-${seq++}`, ...data };
        services.set(slug, row);
        return { id: row.id };
      }),
      update: vi.fn(),
    },
    staffProfile: {
      findUnique: vi.fn(async ({ where }: { where: { code: string } }) => {
        const row = staff.get(where.code);
        return row ? { id: row.id } : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { code: string } }) => {
        const row = staff.get(where.code);
        if (!row) throw new Error(`StaffProfile not found: ${where.code}`);
        return { id: row.id };
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const code = String(data.code);
        if (staff.has(code)) {
          throw { code: "P2002", meta: { target: ["code"] } };
        }
        const row = { id: `st-${seq++}`, ...data };
        staff.set(code, row);
        return { id: row.id };
      }),
      update: vi.fn(),
    },
    servicePackage: {
      findUnique: vi.fn(async ({ where }: { where: { code: string } }) => {
        const row = packages.get(where.code);
        return row ? { id: row.id } : null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const code = String(data.code);
        if (packages.has(code)) {
          throw { code: "P2002", meta: { target: ["code"] } };
        }
        const row = { id: `pkg-${seq++}`, ...data };
        packages.set(code, row);
        return { id: row.id };
      }),
      update: vi.fn(),
    },
  };

  const client = {
    ...txClient,
    async $transaction<T>(fn: (tx: typeof txClient) => Promise<T>): Promise<T> {
      return fn(txClient);
    },
    _stores: { services, staff, packages },
  };

  return client;
}

describe("seedInitialData (production-safe initial catalogue provisioning)", () => {
  it("creates 6 active services, 5 active consultancy demo staff, and 5 active demo packages", async () => {
    const prisma = createInMemoryPrisma();
    const summary = await seedInitialData(prisma as never);

    expect(summary).toEqual({
      services: { created: 6, skipped: 0 },
      staff: { created: 5, skipped: 0 },
      packages: { created: 5, skipped: 0 },
    });
    expect(prisma._stores.services.size).toBe(6);
    expect(prisma._stores.staff.size).toBe(5);
    expect(prisma._stores.packages.size).toBe(5);

    for (const st of prisma._stores.staff.values()) {
      expect(st.isActive).toBe(true);
      expect(st.isAvailableForConsultancy).toBe(true);
      expect(st.experienceYears).toBe(0);
      expect(st.consultancyPriceInr).toBeNull();
      expect(st.mobileNumber).toBeUndefined();
      expect(st.email).toBeUndefined();
    }

    for (const pkg of prisma._stores.packages.values()) {
      expect(pkg.isActive).toBe(true);
    }

    const premium = prisma._stores.packages.get("PKG-PREMIUM") as {
      includedStaffCount: number;
      includedStaff: { create: unknown[] };
      includedServices: { create: unknown[] };
    };
    expect(premium.includedStaffCount).toBe(6);
    expect(premium.includedStaff.create).toHaveLength(5);
    expect(premium.includedServices.create).toHaveLength(6);
  });

  it("is idempotent on re-run and preserves existing admin edits, deactivated records, Virat, and removed relationships", async () => {
    const prisma = createInMemoryPrisma({
      services: [
        {
          id: "existing-vip",
          slug: "celebrity-vip-bouncers",
          name: "VIP Protection (Admin Renamed)",
          isActive: false,
        },
      ],
      staff: [
        {
          id: "virat-id",
          code: "SB-VIRAT-12CEEB",
          displayName: "Virat",
          isActive: false,
          isAvailableForConsultancy: true,
        },
        {
          id: "demo-1-id",
          code: "DEMO-STAFF-01",
          displayName: "Demo Staff 01 (Edited)",
          isActive: false,
          services: { create: [] }, // admin intentionally removed service links
        },
      ],
    });

    const first = await seedInitialData(prisma as never);
    expect(first).toEqual({
      services: { created: 5, skipped: 1 },
      staff: { created: 4, skipped: 1 },
      packages: { created: 5, skipped: 0 },
    });

    expect(prisma.service.update).not.toHaveBeenCalled();
    expect(prisma.staffProfile.update).not.toHaveBeenCalled();
    expect(prisma.servicePackage.update).not.toHaveBeenCalled();

    const vip = prisma._stores.services.get("celebrity-vip-bouncers");
    expect(vip?.name).toBe("VIP Protection (Admin Renamed)");
    expect(vip?.isActive).toBe(false);

    const virat = prisma._stores.staff.get("SB-VIRAT-12CEEB");
    expect(virat?.displayName).toBe("Virat");
    expect(virat?.isAvailableForConsultancy).toBe(true);

    const demo1 = prisma._stores.staff.get("DEMO-STAFF-01") as { services: { create: unknown[] } };
    expect(demo1.services.create).toEqual([]);

    const second = await seedInitialData(prisma as never);
    expect(second).toEqual({
      services: { created: 0, skipped: 6 },
      staff: { created: 0, skipped: 5 },
      packages: { created: 0, skipped: 5 },
    });
  });

  it("handles concurrent executions safely without creating duplicates", async () => {
    const prisma = createInMemoryPrisma();
    const [r1, r2] = await Promise.all([
      seedInitialData(prisma as never),
      seedInitialData(prisma as never),
    ]);

    expect(r1.services.created + r2.services.created).toBe(SEED_SERVICES.length);
    expect(r1.staff.created + r2.staff.created).toBe(SEED_DEMO_STAFF.length);
    expect(r1.packages.created + r2.packages.created).toBe(SEED_DEMO_PACKAGES.length);
    expect(prisma._stores.services.size).toBe(6);
    expect(prisma._stores.staff.size).toBe(5);
    expect(prisma._stores.packages.size).toBe(5);
  });

  it("handles expected P2002 race on stable key but propagates unrelated P2002 or DB errors", async () => {
    const prisma = createInMemoryPrisma();
    // Simulate another worker inserting celebrity-vip-bouncers between findUnique and create
    prisma.service.create.mockImplementationOnce(async () => {
      prisma._stores.services.set("celebrity-vip-bouncers", {
        id: "raced-svc",
        slug: "celebrity-vip-bouncers",
      });
      throw { code: "P2002", meta: { target: ["slug"] } };
    });

    const okSummary = await seedInitialData(prisma as never);
    expect(okSummary.services.created).toBe(5);
    expect(okSummary.services.skipped).toBe(1);

    // Unrelated P2002 (e.g. email constraint) must NOT be swallowed
    const prisma2 = createInMemoryPrisma();
    prisma2.staffProfile.create.mockRejectedValueOnce({
      code: "P2002",
      meta: { target: ["email"] },
    });
    await expect(seedInitialData(prisma2 as never)).rejects.toMatchObject({
      code: "P2002",
    });

    // Unexpected DB error must NOT be swallowed
    const prisma3 = createInMemoryPrisma();
    prisma3.service.create.mockRejectedValueOnce(new Error("connection lost"));
    await expect(seedInitialData(prisma3 as never)).rejects.toThrow("connection lost");
  });

  it("configures all seeded demo staff and packages as active and available for consultancy by default", () => {
    for (const st of SEED_DEMO_STAFF) {
      expect(st.isActive).toBe(true);
      expect(st.isAvailableForConsultancy).toBe(true);
    }
    for (const pkg of SEED_DEMO_PACKAGES) {
      expect(pkg.isActive).toBe(true);
    }
  });
});
