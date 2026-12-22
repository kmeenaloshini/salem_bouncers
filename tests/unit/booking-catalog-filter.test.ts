import { describe, expect, it, vi } from "vitest";
import {
  filterEligibleConsultancyStaff,
  filterEligiblePackages,
  mergePreselectedDraftState,
  resolvePreselectedServiceSlugs,
  resolvePreselectedStaffBookingState,
} from "@/lib/booking-catalog-filter";
import {
  clearBookingDraft,
  INITIAL_BOOKING_DRAFT,
  readBookingDraft,
  writeBookingDraft,
} from "@/lib/booking-selection-storage";
import {
  clearBookingCatalogCache,
  fetchBookingCatalog,
  peekBookingCatalogCache,
} from "@/lib/api/booking-client";
import {
  ADMIN_CACHE_KEYS,
  fetchAdminCached,
  invalidateAdminCache,
  peekAdminCache,
} from "@/lib/api/client";
import type {
  PublicPackageItem,
  PublicServiceItem,
  PublicStaffItem,
} from "@/types/booking-api";

const makeStaff = (overrides: Partial<PublicStaffItem> = {}): PublicStaffItem => ({
  id: "550e8400-e29b-41d4-a716-446655440001",
  code: "SB-01",
  displayName: "Officer One",
  photoUrl: null,
  serviceCategory: "Celebrity & VIP Bouncers",
  gender: "Male",
  heightCm: 182,
  weightKg: 82,
  experienceYears: 5,
  specialization: "Close Protection",
  languages: "Tamil, English",
  location: "Salem",
  description: null,
  consultancyPriceInr: 4500,
  services: [{ slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" }],
  ...overrides,
});

const makePkg = (overrides: Partial<PublicPackageItem> = {}): PublicPackageItem => ({
  id: "550e8400-e29b-41d4-a716-446655440010",
  code: "PKG-GOLD",
  name: "Gold",
  description: "Event package",
  priceInr: 12000,
  includedStaffCount: 3,
  durationLabel: "6 hours",
  conditions: null,
  includedServices: [{ slug: "wedding-events", name: "Wedding Events" }],
  includedStaff: [],
  ...overrides,
});

describe("booking catalog filtering helpers", () => {
  it("returns no staff or packages when no services are selected", () => {
    expect(filterEligibleConsultancyStaff([makeStaff()], [])).toEqual([]);
    expect(filterEligiblePackages([makePkg()], [])).toEqual([]);
  });

  it("filters consultancy staff strictly by StaffService slugs (no serviceCategory fallback) and supports multi-service", () => {
    const vipStaff = makeStaff({ id: "id-vip" });
    const weddingStaff = makeStaff({
      id: "id-wedding",
      serviceCategory: "Wedding Events",
      services: [{ slug: "wedding-events", name: "Wedding Events" }],
    });
    const unlinkedSameCategory = makeStaff({
      id: "id-unlinked",
      serviceCategory: "Celebrity & VIP Bouncers",
      services: [],
    });

    const single = filterEligibleConsultancyStaff(
      [vipStaff, weddingStaff, unlinkedSameCategory],
      ["celebrity-vip-bouncers"],
    );
    expect(single.map((s) => s.id)).toEqual(["id-vip"]);

    const multi = filterEligibleConsultancyStaff(
      [vipStaff, weddingStaff, unlinkedSameCategory],
      ["celebrity-vip-bouncers", "wedding-events"],
    );
    expect(multi.map((s) => s.id)).toEqual(["id-vip", "id-wedding"]);
  });

  it("filters packages by PackageIncludedService slugs", () => {
    const weddingPkg = makePkg({ id: "pkg-w" });
    const psoPkg = makePkg({
      id: "pkg-p",
      includedServices: [{ slug: "pso", name: "PSO" }],
    });

    expect(
      filterEligiblePackages([weddingPkg, psoPkg], ["wedding-events"]).map((p) => p.id),
    ).toEqual(["pkg-w"]);
    expect(
      filterEligiblePackages([weddingPkg, psoPkg], ["wedding-events", "pso"]).map((p) => p.id),
    ).toEqual(["pkg-w", "pkg-p"]);
  });

  it("forwards event schedule filters in fetchBookingCatalog", async () => {
    clearBookingCatalogCache();
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, data: { services: [], staff: [], packages: [] } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    try {
      await fetchBookingCatalog(undefined, {
        eventDate: "2027-01-15",
        endDate: "2027-01-16",
        startTime: "18:00",
        duration: "Multiple days",
      });

      const calledUrl = String(fetchSpy.mock.calls[0][0]);
      expect(calledUrl).toContain("eventDate=2027-01-15");
      expect(calledUrl).toContain("endDate=2027-01-16");
      expect(calledUrl).toContain("startTime=18%3A00");
      expect(calledUrl).toContain("duration=Multiple+days");
    } finally {
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });

  it("caches and deduplicates catalog requests by canonical serviceSlugs and honors AbortSignal", async () => {
    clearBookingCatalogCache();
    const fetchSpy = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ success: true, data: { services: [], staff: [], packages: [] } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    try {
      await fetchBookingCatalog(undefined, { servicesOnly: true });
      await fetchBookingCatalog(undefined, { servicesOnly: true });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0][0])).toContain("servicesOnly=1");

      await fetchBookingCatalog(undefined, { serviceSlugs: ["pso", "wedding-events", "pso"] });
      await fetchBookingCatalog(undefined, { serviceSlugs: ["wedding-events", "pso"] });
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(String(fetchSpy.mock.calls[1][0])).toContain("serviceSlugs=pso%2Cwedding-events");

      const controller = new AbortController();
      controller.abort();
      await expect(
        fetchBookingCatalog(controller.signal, { serviceSlugs: ["lady-bouncers"] }),
      ).rejects.toThrow();
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    } finally {
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });

  it("separates cache entries by booking mode, deduplicates concurrent in-flight calls, and clears cache on invalidation", async () => {
    clearBookingCatalogCache();
    const fetchSpy = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ success: true, data: { services: [], staff: [], packages: [] } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    try {
      // Concurrent in-flight deduplication for CONSULTANCY
      await Promise.all([
        fetchBookingCatalog(undefined, { mode: "CONSULTANCY", serviceSlugs: ["pso"] }),
        fetchBookingCatalog(undefined, { mode: "CONSULTANCY", serviceSlugs: ["pso"] }),
      ]);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0][0])).toContain("mode=CONSULTANCY");

      // PACKAGE mode does NOT reuse CONSULTANCY cache
      await fetchBookingCatalog(undefined, { mode: "PACKAGE", serviceSlugs: ["pso"] });
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(String(fetchSpy.mock.calls[1][0])).toContain("mode=PACKAGE");

      // Cache invalidation forces re-fetch
      clearBookingCatalogCache();
      await fetchBookingCatalog(undefined, { mode: "CONSULTANCY", serviceSlugs: ["pso"] });
      expect(fetchSpy).toHaveBeenCalledTimes(3);
    } finally {
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });
});

describe("resolvePreselectedStaffBookingState (Team → Booking preselection)", () => {
  const activeServices: PublicServiceItem[] = [
    { id: "s1", slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers", icon: "🛡️", description: "" },
    { id: "s2", slug: "stage-decoration", name: "Stage Decoration", icon: "✨", description: "" },
    { id: "s3", slug: "lady-bouncers", name: "Lady Bouncers", icon: "👩", description: "" },
    { id: "s4", slug: "pso", name: "PSO", icon: "🕶️", description: "" },
  ];

  const ID_1 = "550e8400-e29b-41d4-a716-446655440001";
  const ID_2 = "550e8400-e29b-41d4-a716-446655440002";
  const ID_NO_SVC = "550e8400-e29b-41d4-a716-446655440003";
  const ID_INACTIVE = "550e8400-e29b-41d4-a716-446655440004";

  it("derives single active service for one selected bouncer", () => {
    const staff = [
      makeStaff({
        id: ID_1,
        services: [{ slug: "pso", name: "PSO" }],
      }),
    ];
    expect(resolvePreselectedStaffBookingState([ID_1], staff, activeServices)).toEqual({
      validStaffIds: [ID_1],
      derivedServiceSlugs: ["pso"],
      notice: null,
    });
  });

  it("derives all active services for a multi-service bouncer and ignores inactive service associations", () => {
    const virat = makeStaff({
      id: ID_1,
      displayName: "Virat",
      services: [
        { slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
        { slug: "stage-decoration", name: "Stage Decoration" },
        { slug: "lady-bouncers", name: "Lady Bouncers" },
        { slug: "retired-inactive-service", name: "Retired Service" },
      ],
    });
    expect(resolvePreselectedStaffBookingState([ID_1], [virat], activeServices)).toEqual({
      validStaffIds: [ID_1],
      derivedServiceSlugs: ["celebrity-vip-bouncers", "stage-decoration", "lady-bouncers"],
      notice: null,
    });
  });

  it("derives deduplicated union of active services for multiple selected bouncers", () => {
    const st1 = makeStaff({
      id: ID_1,
      services: [
        { slug: "celebrity-vip-bouncers", name: "Celebrity & VIP Bouncers" },
        { slug: "lady-bouncers", name: "Lady Bouncers" },
      ],
    });
    const st2 = makeStaff({
      id: ID_2,
      services: [
        { slug: "lady-bouncers", name: "Lady Bouncers" },
        { slug: "pso", name: "PSO" },
      ],
    });
    expect(resolvePreselectedStaffBookingState([ID_1, ID_2], [st1, st2], activeServices)).toEqual({
      validStaffIds: [ID_1, ID_2],
      derivedServiceSlugs: ["celebrity-vip-bouncers", "lady-bouncers", "pso"],
      notice: null,
    });
  });

  it("rejects bouncers with no active services or unavailable IDs with a clear notice and no silent fallback", () => {
    const noSvc = makeStaff({ id: ID_NO_SVC, displayName: "No Service Officer", services: [] });
    const res = resolvePreselectedStaffBookingState([ID_NO_SVC, ID_INACTIVE], [noSvc], activeServices);
    expect(res.validStaffIds).toEqual([]);
    expect(res.derivedServiceSlugs).toEqual([]);
    expect(res.notice).toContain("No Service Officer");
    expect(res.notice).toContain("unavailable");
  });

  it("returns empty state with no notice when no bouncer is preselected", () => {
    expect(resolvePreselectedStaffBookingState([], [makeStaff({ id: ID_1 })], activeServices)).toEqual({
      validStaffIds: [],
      derivedServiceSlugs: [],
      notice: null,
    });
  });

  it("preserves preselected services and staff UUIDs in sessionStorage across Booking <-> Select Bouncer navigation", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
    try {
      clearBookingDraft();
      writeBookingDraft({
        ...INITIAL_BOOKING_DRAFT,
        bookingModel: "CONSULTANCY",
        selectedServices: ["celebrity-vip-bouncers", "stage-decoration", "lady-bouncers"],
        selectedStaffIds: [ID_1],
      });
      const restored = readBookingDraft();
      expect(restored.selectedServices).toEqual([
        "celebrity-vip-bouncers",
        "stage-decoration",
        "lady-bouncers",
      ]);
      expect(restored.selectedStaffIds).toEqual([ID_1]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("merges delayed URL preselection into latest draft without overwriting concurrent edits or truncating existing staff", () => {
    // Customer had previously selected ID_2 (staffCount "1") and added "wedding-events" while the request was delayed.
    const latestDraft = {
      selectedServices: ["wedding-events"],
      selectedStaffIds: [ID_2],
      staffCount: "1",
    };

    const merged = mergePreselectedDraftState(
      latestDraft,
      [ID_1],
      ["celebrity-vip-bouncers", "pso"],
    );

    expect(merged.selectedServices).toEqual([
      "wedding-events",
      "celebrity-vip-bouncers",
      "pso",
    ]);
    expect(merged.selectedStaffIds).toEqual([ID_1, ID_2]);
    expect(merged.staffCount).toBe("2");
    expect(merged.bookingModel).toBe("CONSULTANCY");
  });

  it("handles fetchBookingCatalog error, retry, and AbortError cleanly without caching failures", async () => {
    clearBookingCatalogCache();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "INTERNAL_ERROR", message: "Temporary server error" },
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { services: activeServices, staff: [makeStaff({ id: ID_1 })], packages: [] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    try {
      // First attempt fails
      await expect(fetchBookingCatalog()).rejects.toThrow("Temporary server error");

      // Retry succeeds without page refresh
      const retried = await fetchBookingCatalog();
      expect(retried.staff.map((s) => s.id)).toEqual([ID_1]);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // Aborted request throws AbortError
      const ac = new AbortController();
      ac.abort();
      await expect(fetchBookingCatalog(ac.signal)).rejects.toMatchObject({ name: "AbortError" });
    } finally {
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });

  it("validates URL service preselection slugs against active services and excludes invalid/inactive slugs", () => {
    const res = resolvePreselectedServiceSlugs(
      ["lady-bouncers", "pso", "lady-bouncers", "inactive-or-unknown", "  "],
      activeServices,
    );
    expect(res.validServiceSlugs).toEqual(["lady-bouncers", "pso"]);
    expect(res.invalidSlugs).toEqual(["inactive-or-unknown"]);

    expect(resolvePreselectedServiceSlugs([], activeServices)).toEqual({
      validServiceSlugs: [],
      invalidSlugs: [],
    });
  });

  it("derives servicesOnly and serviceSlugs from cached full catalog while isolating availability filters", async () => {
    clearBookingCatalogCache();
    const vipStaff = makeStaff({
      id: "550e8400-e29b-41d4-a716-446655440010",
      services: [{ slug: "lady-bouncers", name: "Lady Bouncers" }],
    });
    const psoStaff = makeStaff({
      id: "550e8400-e29b-41d4-a716-446655440011",
      services: [{ slug: "pso", name: "PSO" }],
    });
    const fetchSpy = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: { services: activeServices, staff: [vipStaff, psoStaff], packages: [] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    try {
      await fetchBookingCatalog();
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // Derived servicesOnly and serviceSlugs-only hit synchronously without extra network fetch
      const servicesOnlyPeek = peekBookingCatalogCache({ servicesOnly: true });
      expect(servicesOnlyPeek?.isStale).toBe(false);
      expect(servicesOnlyPeek?.data.services).toHaveLength(activeServices.length);

      const psoPeek = peekBookingCatalogCache({ serviceSlugs: ["pso"] });
      expect(psoPeek?.isStale).toBe(false);
      expect(psoPeek?.data.staff.map((s) => s.id)).toEqual([psoStaff.id]);

      // Availability-filtered query MUST NOT derive from unfiltered cache
      expect(
        peekBookingCatalogCache({
          serviceSlugs: ["pso"],
          eventDate: "2026-12-25",
          startTime: "18:00",
          duration: "6 hours",
        }),
      ).toBeNull();
    } finally {
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });

  it("handles corrupt sessionStorage catalog entries safely and supports admin in-memory SWR cache", async () => {
    clearBookingCatalogCache();
    invalidateAdminCache();

    // Corrupt sessionStorage entry is safely ignored and evicted
    const storageMap = new Map<string, string>([
      ["sb_catalog_v1:/api/v1/bookings/catalog", "{corrupt-json"],
    ]);
    vi.stubGlobal("window", {
      sessionStorage: {
        get length() {
          return storageMap.size;
        },
        key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => void storageMap.set(k, v),
        removeItem: (k: string) => void storageMap.delete(k),
      },
    });
    expect(peekBookingCatalogCache()).toBeNull();
    expect(storageMap.has("sb_catalog_v1:/api/v1/bookings/catalog")).toBe(false);

    const adminFetch = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ success: true, data: { items: [{ id: "1" }], counts: { total: 1 } } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", adminFetch);

    try {
      const [a, b] = await Promise.all([
        fetchAdminCached<{ items: { id: string }[] }>(ADMIN_CACHE_KEYS.STAFF),
        fetchAdminCached<{ items: { id: string }[] }>(ADMIN_CACHE_KEYS.STAFF),
      ]);
      expect(adminFetch).toHaveBeenCalledTimes(1);
      expect(a.items).toEqual([{ id: "1" }]);
      expect(b.items).toEqual([{ id: "1" }]);

      // Admin cache is strictly in-memory (never persisted to sessionStorage)
      expect(storageMap.size).toBe(0);
      expect(peekAdminCache(ADMIN_CACHE_KEYS.STAFF)?.isStale).toBe(false);

      invalidateAdminCache(ADMIN_CACHE_KEYS.STAFF);
      expect(peekAdminCache(ADMIN_CACHE_KEYS.STAFF)).toBeNull();
    } finally {
      invalidateAdminCache();
      clearBookingCatalogCache();
      vi.unstubAllGlobals();
    }
  });
});
