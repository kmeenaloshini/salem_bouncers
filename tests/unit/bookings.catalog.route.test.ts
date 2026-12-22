import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const repo = vi.hoisted(() => ({
  getCatalog: vi.fn(),
}));

vi.mock("@/server/modules/bookings/booking.repository", () => ({
  bookingRepository: repo,
}));

import { GET as catalogRoute } from "@/app/api/v1/bookings/catalog/route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/v1/bookings/catalog", () => {
  it("forwards filters and returns public-safe catalog without internal salary or commission", async () => {
    repo.getCatalog.mockResolvedValueOnce({
      services: [{ id: "s1", slug: "wedding-events", name: "Wedding Events", icon: "💍", description: "desc" }],
      staff: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          code: "staff-1",
          displayName: "Arjun K.",
          photoUrl: null,
          serviceCategory: "Celebrity & VIP Bouncers",
          gender: "Male",
          heightCm: 182,
          weightKg: 88,
          experienceYears: 6,
          specialization: "Close protection",
          languages: "Tamil, English",
          location: "Salem",
          consultancyPriceInr: 4500,
        },
      ],
      packages: [],
    });

    const res = await catalogRoute(
      new NextRequest("http://localhost/api/v1/bookings/catalog?minHeight=175&minWeight=75&gender=Male"),
    );

    expect(res.status).toBe(200);
    expect(repo.getCatalog).toHaveBeenCalledWith({
      minHeight: 175,
      minWeight: 75,
      gender: "Male",
    });

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.staff).toHaveLength(1);
    expect(body.data.staff[0]).not.toHaveProperty("internalSalaryInr");
    expect(body.data.staff[0]).not.toHaveProperty("commissionPercentOverride");
  });

  it("rejects invalid filter query parameters with 422", async () => {
    const res = await catalogRoute(
      new NextRequest("http://localhost/api/v1/bookings/catalog?gender=Other"),
    );
    expect(res.status).toBe(422);
    expect(repo.getCatalog).not.toHaveBeenCalled();
  });

  it("forwards servicesOnly and serviceSlugs to repository", async () => {
    repo.getCatalog.mockResolvedValue({ services: [], staff: [], packages: [] });

    const servicesRes = await catalogRoute(
      new NextRequest("http://localhost/api/v1/bookings/catalog?servicesOnly=1"),
    );
    expect(servicesRes.status).toBe(200);
    expect(repo.getCatalog).toHaveBeenCalledWith({ servicesOnly: true });

    const filteredRes = await catalogRoute(
      new NextRequest("http://localhost/api/v1/bookings/catalog?serviceSlugs=wedding-events,pso&mode=CONSULTANCY"),
    );
    expect(filteredRes.status).toBe(200);
    expect(repo.getCatalog).toHaveBeenCalledWith({
      serviceSlugs: ["wedding-events", "pso"],
      mode: "CONSULTANCY",
    });

    const invalidModeRes = await catalogRoute(
      new NextRequest("http://localhost/api/v1/bookings/catalog?mode=INVALID"),
    );
    expect(invalidModeRes.status).toBe(422);
  });
});
