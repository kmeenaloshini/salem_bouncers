import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { forbidden, notFound, serviceUnavailable, validationError } from "@/server/lib/errors";
import type { AdminBookingDetail, AdminBookingListData } from "@/types/booking-api";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  listBookings: vi.fn(),
  listActivePackages: vi.fn(),
  getBooking: vi.fn(),
  updateBookingStatus: vi.fn(),
  updateBookingQuotation: vi.fn(),
  resendBookingNotification: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/lib/request-guards", () => ({
  assertAllowedOrigin: mocks.assertAllowedOrigin,
}));

vi.mock("@/server/modules/bookings/booking.admin.service", () => ({
  bookingAdminService: {
    listBookings: mocks.listBookings,
    listActivePackages: mocks.listActivePackages,
    getBooking: mocks.getBooking,
    updateBookingStatus: mocks.updateBookingStatus,
    updateBookingQuotation: mocks.updateBookingQuotation,
    resendBookingNotification: mocks.resendBookingNotification,
  },
}));

import { GET as listRoute } from "@/app/api/admin/bookings/route";
import { GET as packagesRoute } from "@/app/api/admin/bookings/packages/route";
import { GET as detailRoute } from "@/app/api/admin/bookings/[id]/route";
import { PATCH as statusRoute } from "@/app/api/admin/bookings/[id]/status/route";
import { PATCH as quotationRoute } from "@/app/api/admin/bookings/[id]/quotation/route";
import { POST as resendRoute } from "@/app/api/admin/bookings/[id]/resend-notification/route";

const SAMPLE_ID = "550e8400-e29b-41d4-a716-446655440000";

const SAMPLE_DETAIL: AdminBookingDetail = {
  id: SAMPLE_ID,
  referenceNumber: "SB-20261214-0001",
  bookingModel: "CONSULTANCY",
  status: "PENDING",
  statusUpdatedAt: "2026-12-14T10:00:00.000Z",
  submittedAt: "2026-12-14T10:00:00.000Z",
  fullName: "Arjun Kumar",
  countryIso: "IN",
  countryCallingCode: "+91",
  mobileNumber: "9876543210",
  normalizedPhone: "+919876543210",
  email: "arjun@example.com",
  eventType: "Corporate Gala",
  eventDate: "2026-12-25",
  endDate: null,
  startTime: "18:00",
  durationLabel: "6 hours",
  venue: "Salem Trade Centre",
  staffCount: 4,
  notes: "Formal attire",
  quotedAmountInr: null,
  quotationNotes: null,
  quotationSnapshot: null,
  notificationStatus: "SENT",
  notificationAttempts: 1,
  notificationLastAttemptAt: "2026-12-14T10:00:05.000Z",
  notificationNextAttemptAt: null,
  notificationSentAt: "2026-12-14T10:00:06.000Z",
  notificationLastError: null,
  services: [{ id: "svc-1", serviceNameSnapshot: "VIP Protection" }],
  staffSelections: [],
  packageSelections: [],
  statusHistory: [
    {
      id: "hist-1",
      fromStatus: null,
      toStatus: "PENDING",
      note: "Booking request submitted",
      changedBy: "customer",
      createdAt: "2026-12-14T10:00:00.000Z",
    },
  ],
};

const SAMPLE_LIST: AdminBookingListData = {
  items: [SAMPLE_DETAIL],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  counts: { total: 1, pending: 1, notificationAttention: 0 },
};

describe("admin booking routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    mocks.assertAllowedOrigin.mockReturnValue(undefined);
    mocks.listBookings.mockResolvedValue(SAMPLE_LIST);
    mocks.listActivePackages.mockResolvedValue([
      {
        id: "550e8400-e29b-41d4-a716-446655440099",
        code: "GOLD",
        name: "Gold Package",
        description: "4 bouncers",
        priceInr: 18000,
        includedStaffCount: 4,
        durationLabel: "6 hours",
        conditions: "Standard terms",
        includedServices: [{ slug: "vip", name: "VIP Protection" }],
      },
    ]);
    mocks.getBooking.mockResolvedValue(SAMPLE_DETAIL);
    mocks.updateBookingStatus.mockResolvedValue({ ...SAMPLE_DETAIL, status: "CONFIRMED" });
    mocks.updateBookingQuotation.mockResolvedValue({
      ...SAMPLE_DETAIL,
      status: "QUOTATION_SHARED",
      quotedAmountInr: 25000,
    });
    mocks.resendBookingNotification.mockResolvedValue({
      booking: { ...SAMPLE_DETAIL, notificationStatus: "SENT" },
      deliveryStatus: "SENT",
    });
  });

  describe("fail-closed real requireAdmin guard", () => {
    it("rejects unauthenticated requests with 401 on all admin booking endpoints", async () => {
      const actualGuard = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
        "@/server/auth/admin-guard",
      );
      mocks.requireAdmin.mockImplementation(actualGuard.requireAdmin);

      const listRes = await listRoute(new NextRequest("http://localhost:3000/api/admin/bookings"));
      expect(listRes.status).toBe(401);

      const pkgRes = await packagesRoute(
        new NextRequest("http://localhost:3000/api/admin/bookings/packages"),
      );
      expect(pkgRes.status).toBe(401);

      const detailRes = await detailRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}`),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(detailRes.status).toBe(401);

      const statusRes = await statusRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "CONFIRMED" }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(statusRes.status).toBe(401);

      const quoteRes = await quotationRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/quotation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quotedAmountInr: 25000 }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(quoteRes.status).toBe(401);

      const resendRes = await resendRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/resend-notification`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(resendRes.status).toBe(401);
    });
  });

  describe("GET /api/admin/bookings", () => {
    it("returns paginated bookings with filters", async () => {
      const res = await listRoute(
        new NextRequest(
          "http://localhost:3000/api/admin/bookings?q=SB-2026&status=PENDING&bookingModel=CONSULTANCY&notificationStatus=FAILED&page=2&pageSize=10",
        ),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.items).toHaveLength(1);
      expect(mocks.listBookings).toHaveBeenCalledWith(
        {
          q: "SB-2026",
          status: "PENDING",
          bookingModel: "CONSULTANCY",
          notificationStatus: "FAILED",
          page: 2,
          pageSize: 10,
        },
        expect.anything(),
      );
    });

    it("returns 422 for invalid query filters", async () => {
      const res = await listRoute(
        new NextRequest("http://localhost:3000/api/admin/bookings?status=BOGUS"),
      );
      expect(res.status).toBe(422);
    });

    it("maps database unavailable errors to 503", async () => {
      mocks.listBookings.mockRejectedValueOnce(serviceUnavailable("Database unavailable"));
      const res = await listRoute(new NextRequest("http://localhost:3000/api/admin/bookings"));
      expect(res.status).toBe(503);
    });
  });

  describe("GET /api/admin/bookings/packages", () => {
    it("returns active catalogue packages for authenticated admin", async () => {
      const res = await packagesRoute(
        new NextRequest("http://localhost:3000/api/admin/bookings/packages"),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.packages).toHaveLength(1);
    });
  });

  describe("GET /api/admin/bookings/[id]", () => {
    it("returns booking detail for a valid UUID", async () => {
      const res = await detailRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}`),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.referenceNumber).toBe("SB-20261214-0001");
    });

    it("returns 422 for an invalid UUID", async () => {
      const res = await detailRoute(
        new NextRequest("http://localhost:3000/api/admin/bookings/not-a-uuid"),
        { params: Promise.resolve({ id: "not-a-uuid" }) },
      );
      expect(res.status).toBe(422);
    });

    it("returns 404 when booking does not exist", async () => {
      mocks.getBooking.mockRejectedValueOnce(notFound("Booking not found."));
      const res = await detailRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}`),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/admin/bookings/[id]/status", () => {
    it("rejects disallowed origin with 403", async () => {
      mocks.assertAllowedOrigin.mockImplementationOnce(() => {
        throw forbidden();
      });
      const res = await statusRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
          body: JSON.stringify({ status: "CONFIRMED" }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(403);
    });

    it("updates status explicitly to QUOTATION_SHARED or CANCELLED without reason", async () => {
      const res = await statusRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "QUOTATION_SHARED" }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(200);
      expect(mocks.updateBookingStatus).toHaveBeenCalledWith(
        SAMPLE_ID,
        "QUOTATION_SHARED",
        undefined,
        { id: "admin-1", role: "ADMIN" },
        expect.anything(),
      );

      const cancelRes = await statusRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "CANCELLED" }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(cancelRes.status).toBe(200);
    });

    it("returns 422 when service rejects an invalid transition", async () => {
      mocks.updateBookingStatus.mockRejectedValueOnce(
        validationError({ status: "Cannot transition." }),
      );
      const res = await statusRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "COMPLETED" }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(422);
    });
  });

  describe("PATCH /api/admin/bookings/[id]/quotation", () => {
    it("rejects disallowed origin with 403", async () => {
      mocks.assertAllowedOrigin.mockImplementationOnce(() => {
        throw forbidden();
      });
      const res = await quotationRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/quotation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quotedAmountInr: 25000 }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(403);
    });

    it("saves custom quotation for valid payload without changing status", async () => {
      const res = await quotationRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/quotation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quotedAmountInr: 25000,
            quotationNotes: "Includes travel",
          }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(200);
      expect(mocks.updateBookingQuotation).toHaveBeenCalledWith(
        SAMPLE_ID,
        {
          mode: "CUSTOM",
          quotedAmountInr: 25000,
          quotationNotes: "Includes travel",
        },
        { id: "admin-1", role: "ADMIN" },
        expect.anything(),
      );
    });

    it("saves existing-package quotation for valid payload", async () => {
      const pkgId = "550e8400-e29b-41d4-a716-446655440099";
      const res = await quotationRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/quotation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "EXISTING_PACKAGE",
            packageId: pkgId,
            quotedAmountInr: 17500,
            quotationNotes: "Custom booking discount",
          }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(200);
      expect(mocks.updateBookingQuotation).toHaveBeenCalledWith(
        SAMPLE_ID,
        {
          mode: "EXISTING_PACKAGE",
          packageId: pkgId,
          quotedAmountInr: 17500,
          quotationNotes: "Custom booking discount",
        },
        { id: "admin-1", role: "ADMIN" },
        expect.anything(),
      );
    });

    it("returns 422 for invalid quotation amount", async () => {
      const res = await quotationRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/quotation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quotedAmountInr: -10 }),
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(422);
    });
  });

  describe("POST /api/admin/bookings/[id]/resend-notification", () => {
    it("rejects disallowed origin with 403", async () => {
      mocks.assertAllowedOrigin.mockImplementationOnce(() => {
        throw forbidden();
      });
      const res = await resendRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/resend-notification`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(403);
    });

    it("triggers notification resend and returns updated booking", async () => {
      const res = await resendRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/resend-notification`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.deliveryStatus).toBe("SENT");
      expect(mocks.resendBookingNotification).toHaveBeenCalledWith(
        SAMPLE_ID,
        { id: "admin-1", role: "ADMIN" },
        expect.anything(),
      );
    });

    it("returns 422 when notification was already sent", async () => {
      mocks.resendBookingNotification.mockRejectedValueOnce(
        validationError({ notificationStatus: "Notification has already been sent for this booking." }),
      );
      const res = await resendRoute(
        new NextRequest(`http://localhost:3000/api/admin/bookings/${SAMPLE_ID}/resend-notification`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: SAMPLE_ID }) },
      );
      expect(res.status).toBe(422);
    });
  });
});
