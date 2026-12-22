import { describe, expect, it, vi } from "vitest";
import {
  configureDemoData,
  DEMO_PACKAGES_CONFIG,
  DEMO_STAFF_CONFIG,
} from "../../scripts/configure-demo-data.mjs";

function makeInMemoryDb(options?: {
  uneditedSeeded?: boolean;
  previouslyConfiguredInactive?: boolean;
  editedCodes?: string[];
  activeCodes?: string[];
}) {
  const t0 = new Date("2026-12-18T10:00:00Z");
  const t1 = new Date("2026-12-18T11:00:00Z");
  const edited = new Set(options?.editedCodes ?? []);
  const active = new Set(options?.activeCodes ?? []);

  const services = [
    { id: "svc-vip", slug: "celebrity-vip-bouncers" },
    { id: "svc-wed", slug: "wedding-events" },
    { id: "svc-stg", slug: "stage-decoration" },
    { id: "svc-wel", slug: "welcome-girls" },
    { id: "svc-lad", slug: "lady-bouncers" },
    { id: "svc-pso", slug: "pso" },
  ];

  const staffStore = new Map<string, Record<string, unknown>>([
    [
      "SB-VIRAT-12CEEB",
      {
        id: "virat-id",
        code: "SB-VIRAT-12CEEB",
        displayName: "Virat",
        isActive: false,
        isAvailableForConsultancy: true,
        createdAt: t0,
        updatedAt: t1,
      },
    ],
  ]);
  const packageStore = new Map<string, Record<string, unknown>>();

  if (options?.uneditedSeeded) {
    for (const s of DEMO_STAFF_CONFIG) {
      const code = String(s.code);
      staffStore.set(code, {
        id: `id-${code}`,
        code,
        displayName: `Demo Staff ${code.slice(-2)}`,
        isActive: active.has(code),
        isAvailableForConsultancy: false,
        createdAt: t0,
        updatedAt: edited.has(code) ? t1 : t0,
      });
    }
    for (const p of DEMO_PACKAGES_CONFIG) {
      const code = String(p.code);
      packageStore.set(code, {
        id: `id-${code}`,
        code,
        name: String(p.name),
        isActive: active.has(code),
        createdAt: t0,
        updatedAt: edited.has(code) ? t1 : t0,
      });
    }
  }

  if (options?.previouslyConfiguredInactive) {
    for (const s of DEMO_STAFF_CONFIG) {
      const code = String(s.code);
      staffStore.set(code, {
        id: `id-${code}`,
        code,
        displayName: s.displayName,
        photoUrl: null,
        serviceCategory: s.serviceCategory,
        gender: s.gender,
        heightCm: s.heightCm,
        weightKg: s.weightKg,
        experienceYears: s.experienceYears,
        specialization: s.specialization,
        languages: s.languages,
        location: s.location,
        description: s.description,
        mobileNumber: null,
        email: null,
        consultancyPriceInr: s.consultancyPriceInr,
        isActive: active.has(code),
        isAvailableForConsultancy: false,
        internalSalaryInr: null,
        commissionPercentOverride: null,
        createdAt: t0,
        updatedAt: t1,
      });
    }
    for (const p of DEMO_PACKAGES_CONFIG) {
      const code = String(p.code);
      packageStore.set(code, {
        id: `id-${code}`,
        code,
        name: p.name,
        description: p.description,
        priceInr: p.priceInr,
        includedStaffCount: p.includedStaffCount,
        durationLabel: p.durationLabel,
        conditions: p.conditions,
        sortOrder: p.sortOrder,
        isActive: active.has(code),
        createdAt: t0,
        updatedAt: t1,
      });
    }
  }

  let seq = 1;
  const tx = {
    staffProfile: {
      findUnique: vi.fn(async ({ where }: { where: { code: string } }) =>
        staffStore.get(where.code) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `new-st-${seq++}`, ...data, createdAt: t0, updatedAt: t0 };
        staffStore.set(String(data.code), row);
        return { id: row.id };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const [k, v] of staffStore.entries()) {
          if (v.id === where.id) {
            staffStore.set(k, { ...v, ...data, updatedAt: t1 });
            return { id: where.id };
          }
        }
        return { id: where.id };
      }),
    },
    servicePackage: {
      findUnique: vi.fn(async ({ where }: { where: { code: string } }) =>
        packageStore.get(where.code) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `new-pkg-${seq++}`, ...data, createdAt: t0, updatedAt: t0 };
        packageStore.set(String(data.code), row);
        return { id: row.id };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const [k, v] of packageStore.entries()) {
          if (v.id === where.id) {
            packageStore.set(k, { ...v, ...data, updatedAt: t1 });
            return { id: where.id };
          }
        }
        return { id: where.id };
      }),
    },
  };

  return {
    service: {
      findMany: vi.fn(async () => services),
    },
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    _stores: { staffStore, packageStore },
    _tx: tx,
  };
}

describe("configureDemoData (controlled demo configuration)", () => {
  it("updates unedited seeded demo staff and packages to active while preserving Virat", async () => {
    const db = makeInMemoryDb({ uneditedSeeded: true });
    const report = await configureDemoData(db as never);

    expect(report).toEqual({
      staff: { created: 0, updated: 5, skipped: 0, failed: 0 },
      packages: { created: 0, updated: 5, skipped: 0, failed: 0 },
    });

    const st1 = db._stores.staffStore.get("DEMO-STAFF-01");
    expect(st1).toMatchObject({
      displayName: "Demo Bouncer 01",
      experienceYears: 5,
      languages: "Tamil, English",
      location: "Salem, Tamil Nadu",
      consultancyPriceInr: 2000,
      isActive: true,
      isAvailableForConsultancy: true,
    });

    const pkgBasic = db._stores.packageStore.get("PKG-BASIC");
    expect(pkgBasic?.isActive).toBe(true);

    const virat = db._stores.staffStore.get("SB-VIRAT-12CEEB");
    expect(virat?.displayName).toBe("Virat");
    expect(db._stores.staffStore.size).toBe(6); // no 6th demo staff created for Premium
  });

  it("skips records already edited or activated by an admin", async () => {
    const db = makeInMemoryDb({
      uneditedSeeded: true,
      editedCodes: ["DEMO-STAFF-02", "PKG-GOLD"],
      activeCodes: ["DEMO-STAFF-03"],
    });
    const report = await configureDemoData(db as never);

    expect(report).toEqual({
      staff: { created: 0, updated: 3, skipped: 2, failed: 0 },
      packages: { created: 0, updated: 4, skipped: 1, failed: 0 },
    });
    // Subsequent re-run skips all 5/5 because updated records now have updatedAt !== createdAt
    const second = await configureDemoData(db as never);
    expect(second).toEqual({
      staff: { created: 0, updated: 0, skipped: 5, failed: 0 },
      packages: { created: 0, updated: 0, skipped: 5, failed: 0 },
    });
  });

  it("creates missing demo records on an empty DB and reports failures without aborting remaining items", async () => {
    const db = makeInMemoryDb({ uneditedSeeded: false });
    db._tx.staffProfile.create.mockRejectedValueOnce(new Error("simulated failure"));

    const report = await configureDemoData(db as never);
    expect(report.staff).toEqual({ created: 4, updated: 0, skipped: 0, failed: 1 });
    expect(report.packages).toEqual({ created: 5, updated: 0, skipped: 0, failed: 0 });
  });

  it("activates previously configured inactive demo records (updatedAt !== createdAt) without touching other fields", async () => {
    const db = makeInMemoryDb({ previouslyConfiguredInactive: true });

    const report = await configureDemoData(db as never);
    expect(report).toEqual({
      staff: { created: 0, updated: 5, skipped: 0, failed: 0 },
      packages: { created: 0, updated: 5, skipped: 0, failed: 0 },
    });

    for (const call of db._tx.staffProfile.update.mock.calls) {
      expect(call[0].data).toEqual({
        isAvailableForConsultancy: true,
        isActive: true,
      });
    }
    for (const call of db._tx.servicePackage.update.mock.calls) {
      expect(call[0].data).toEqual({
        isActive: true,
      });
    }

    expect(db._stores.staffStore.get("DEMO-STAFF-01")).toMatchObject({
      isActive: true,
      isAvailableForConsultancy: true,
    });
    expect(db._stores.packageStore.get("PKG-PREMIUM")).toMatchObject({
      isActive: true,
    });
    expect(db._stores.staffStore.get("SB-VIRAT-12CEEB")?.isActive).toBe(false);

    // Re-running skips all 5/5 now that they are active
    const second = await configureDemoData(db as never);
    expect(second).toEqual({
      staff: { created: 0, updated: 0, skipped: 5, failed: 0 },
      packages: { created: 0, updated: 0, skipped: 5, failed: 0 },
    });
  });

  it("skips previously configured demo records if an admin edited any field (even when still inactive)", async () => {
    const db = makeInMemoryDb({ previouslyConfiguredInactive: true });
    const staff2 = db._stores.staffStore.get("DEMO-STAFF-02")!;
    staff2.consultancyPriceInr = 2200; // admin-edited price
    const staff4 = db._stores.staffStore.get("DEMO-STAFF-04")!;
    staff4.mobileNumber = "+919999999999"; // admin-added contact detail
    const pkgSilver = db._stores.packageStore.get("PKG-SILVER")!;
    pkgSilver.priceInr = 9500; // admin-edited package price

    const report = await configureDemoData(db as never);
    expect(report).toEqual({
      staff: { created: 0, updated: 3, skipped: 2, failed: 0 },
      packages: { created: 0, updated: 4, skipped: 1, failed: 0 },
    });

    expect(db._stores.staffStore.get("DEMO-STAFF-02")).toMatchObject({
      consultancyPriceInr: 2200,
      isActive: false,
      isAvailableForConsultancy: false,
    });
    expect(db._stores.staffStore.get("DEMO-STAFF-04")).toMatchObject({
      mobileNumber: "+919999999999",
      isActive: false,
      isAvailableForConsultancy: false,
    });
    expect(db._stores.packageStore.get("PKG-SILVER")).toMatchObject({
      priceInr: 9500,
      isActive: false,
    });
  });

  it("activates previously configured demo staff that are active but have isAvailableForConsultancy=false, while skipping admin-edited ones", async () => {
    const db = makeInMemoryDb({
      previouslyConfiguredInactive: true,
      activeCodes: ["DEMO-STAFF-01", "DEMO-STAFF-02", "DEMO-STAFF-03", "DEMO-STAFF-04"],
    });
    // Simulate an admin edit on DEMO-STAFF-02 even though it is active & unavailable for consultancy
    db._stores.staffStore.get("DEMO-STAFF-02")!.consultancyPriceInr = 2500;

    const report = await configureDemoData(db as never);
    expect(report).toEqual({
      staff: { created: 0, updated: 4, skipped: 1, failed: 0 },
      packages: { created: 0, updated: 5, skipped: 0, failed: 0 },
    });

    for (const call of db._tx.staffProfile.update.mock.calls) {
      expect(call[0].data).toEqual({
        isAvailableForConsultancy: true,
        isActive: true,
      });
    }

    expect(db._stores.staffStore.get("DEMO-STAFF-01")).toMatchObject({
      isActive: true,
      isAvailableForConsultancy: true,
    });
    expect(db._stores.staffStore.get("DEMO-STAFF-02")).toMatchObject({
      consultancyPriceInr: 2500,
      isActive: true,
      isAvailableForConsultancy: false,
    });

    // Re-running is idempotent: skips all 5 staff
    const second = await configureDemoData(db as never);
    expect(second.staff).toEqual({ created: 0, updated: 0, skipped: 5, failed: 0 });
  });
});
