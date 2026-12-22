import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";
import { resolveDashboardPeriod } from "@/server/modules/dashboard/dashboard.admin.schema";
import {
  decodeCustomerId,
  encodeCustomerId,
  parseAdminCustomerListQuery,
} from "@/server/modules/customers/customer.admin.schema";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getDashboard: vi.fn(),
  listCustomers: vi.fn(),
  getCustomer: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/modules/dashboard/dashboard.admin.service", () => ({
  dashboardAdminService: {
    getDashboard: mocks.getDashboard,
  },
}));

vi.mock("@/server/modules/customers/customer.admin.service", () => ({
  customerAdminService: {
    listCustomers: mocks.listCustomers,
    getCustomer: mocks.getCustomer,
  },
}));

import { GET as dashboardRoute } from "@/app/api/admin/dashboard/route";
import { GET as customersListRoute } from "@/app/api/admin/customers/route";
import { GET as customerDetailRoute } from "@/app/api/admin/customers/[id]/route";

describe("Stage 4 schemas", () => {
  it("resolves dashboard date presets in IST and rejects invalid custom ranges", () => {
    const fixedNow = new Date("2026-12-14T08:00:00.000Z"); // 13:30 IST on 2026-12-14
    const today = resolveDashboardPeriod(new URLSearchParams({ preset: "today" }), fixedNow);
    expect(today.from).toBe("2026-12-14");
    expect(today.to).toBe("2026-12-14");

    const sevenDays = resolveDashboardPeriod(new URLSearchParams({ preset: "7d" }), fixedNow);
    expect(sevenDays.from).toBe("2026-12-08");
    expect(sevenDays.to).toBe("2026-12-14");

    const month = resolveDashboardPeriod(new URLSearchParams({ preset: "month" }), fixedNow);
    expect(month.from).toBe("2026-12-01");

    const all = resolveDashboardPeriod(new URLSearchParams({ preset: "all" }), fixedNow);
    expect(all.createdStartAt).toBeNull();

    expect(() =>
      resolveDashboardPeriod(
        new URLSearchParams({ preset: "custom", from: "2026-12-15", to: "2026-12-10" }),
        fixedNow,
      ),
    ).toThrowError(AppError);
  });

  it("encodes/decodes normalized phone customer IDs and validates list queries", () => {
    const encoded = encodeCustomerId("+919876543210");
    expect(decodeCustomerId(encoded)).toBe("+919876543210");
    expect(() => decodeCustomerId("not-a-phone")).toThrowError(AppError);

    const parsed = parseAdminCustomerListQuery(
      new URLSearchParams({
        q: "Ravi",
        status: "confirmed",
        sortBy: "bookingCount",
        sortOrder: "desc",
        page: "2",
        pageSize: "15",
      }),
    );
    expect(parsed).toEqual({
      q: "Ravi",
      status: "CONFIRMED",
      from: undefined,
      to: undefined,
      sortBy: "bookingCount",
      sortOrder: "desc",
      page: 2,
      pageSize: 15,
    });
  });
});

describe("Stage 4 admin dashboard & customer routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1" });
    mocks.getDashboard.mockResolvedValue({ filter: { preset: "30d", from: null, to: null } });
    mocks.listCustomers.mockResolvedValue({ items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 } });
    mocks.getCustomer.mockResolvedValue({ id: encodeCustomerId("+919876543210"), totalBookings: 1 });
  });

  it("enforces fail-closed real requireAdmin guard on all Stage 4 endpoints", async () => {
    const actualGuard = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
      "@/server/auth/admin-guard",
    );
    mocks.requireAdmin.mockImplementation(actualGuard.requireAdmin);

    expect((await dashboardRoute(new NextRequest("http://localhost/api/admin/dashboard"))).status).toBe(401);
    expect((await customersListRoute(new NextRequest("http://localhost/api/admin/customers"))).status).toBe(401);

    const cid = encodeCustomerId("+919876543210");
    expect(
      (
        await customerDetailRoute(new NextRequest(`http://localhost/api/admin/customers/${cid}`), {
          params: Promise.resolve({ id: cid }),
        })
      ).status,
    ).toBe(401);
  });

  it("returns 200 for authenticated requests and 422 for invalid customer IDs", async () => {
    const dashRes = await dashboardRoute(
      new NextRequest("http://localhost/api/admin/dashboard?preset=7d"),
    );
    expect(dashRes.status).toBe(200);

    const listRes = await customersListRoute(
      new NextRequest("http://localhost/api/admin/customers?q=Arun"),
    );
    expect(listRes.status).toBe(200);

    const badIdRes = await customerDetailRoute(
      new NextRequest("http://localhost/api/admin/customers/invalid!"),
      { params: Promise.resolve({ id: "invalid!" }) },
    );
    expect(badIdRes.status).toBe(422);
  });
});
