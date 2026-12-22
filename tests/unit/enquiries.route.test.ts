import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rateLimit = vi.hoisted(() => ({
  enforceIpRateLimit: vi.fn(),
  hashIdentifier: vi.fn((_kind: string, value: string) => `hash:${value}`),
}));

const service = vi.hoisted(() => ({
  submit: vi.fn(),
}));

vi.mock("@/server/rate-limit/enquiry-rate-limit", () => rateLimit);
vi.mock("@/server/modules/enquiries/enquiry.service", () => ({ enquiryService: service }));

import { POST } from "@/app/api/v1/enquiries/route";

beforeEach(() => {
  vi.clearAllMocks();
  service.submit.mockResolvedValue({
    kind: "created",
    receipt: {
      referenceNumber: "SB-ENQ-001001",
      submittedAt: new Date("2026-12-11T10:00:00Z"),
    },
  });
});

describe("POST /api/v1/enquiries client IP handling", () => {
  it("skips IP rate limiting and passes ipHash=null when client IP is unavailable", async () => {
    const request = new NextRequest("http://localhost/api/v1/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": "8f14e45f-ceea-467f-a8f7-123456789abc",
      },
      body: JSON.stringify({
        fullName: "Arun Kumar",
        countryIso: "IN",
        mobileNumber: "9876543210",
        consent: true,
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(rateLimit.enforceIpRateLimit).not.toHaveBeenCalled();
    expect(rateLimit.hashIdentifier).not.toHaveBeenCalledWith("ip", "unknown");
    expect(service.submit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ ipHash: null }),
    );
  });

  it("enforces IP rate limiting when client IP is present", async () => {
    const request = new NextRequest("http://localhost/api/v1/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": "8f14e45f-ceea-467f-a8f7-123456789abc",
        "x-forwarded-for": "203.0.113.10",
      },
      body: JSON.stringify({
        fullName: "Arun Kumar",
        countryIso: "IN",
        mobileNumber: "9876543210",
        consent: true,
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(rateLimit.hashIdentifier).toHaveBeenCalledWith("ip", "203.0.113.10");
    expect(rateLimit.enforceIpRateLimit).toHaveBeenCalledWith("hash:203.0.113.10");
  });
});
