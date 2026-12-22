import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOOKING_BUFFER_MS,
  InvalidBookingIntervalError,
  intervalsOverlap,
  intervalsOverlapWithBuffer,
  parseAvailabilityInterval,
  parseBookingEventInterval,
  parseTimeTo24Hour,
} from "@/lib/booking-interval";
import { AppError, forbidden } from "@/server/lib/errors";
import { parseAdminAvailabilityCreate } from "@/server/modules/availability/availability.admin.schema";
import {
  parseAdminAssignStaff,
  parseAdminReplaceStaff,
} from "@/server/modules/assignments/assignment.admin.schema";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  assertAllowedOrigin: vi.fn(),
  listAvailability: vi.fn(),
  createAvailability: vi.fn(),
  updateAvailability: vi.fn(),
  cancelAvailability: vi.fn(),
  checkBookingAvailability: vi.fn(),
  listAssignments: vi.fn(),
  assignStaff: vi.fn(),
  replaceStaff: vi.fn(),
}));

vi.mock("@/server/auth/admin-guard", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/lib/request-guards", () => ({
  assertAllowedOrigin: mocks.assertAllowedOrigin,
}));

vi.mock("@/server/modules/availability/availability.admin.service", () => ({
  availabilityAdminService: {
    listAvailability: mocks.listAvailability,
    createAvailability: mocks.createAvailability,
    updateAvailability: mocks.updateAvailability,
    cancelAvailability: mocks.cancelAvailability,
  },
}));

vi.mock("@/server/modules/assignments/assignment.admin.service", () => ({
  assignmentAdminService: {
    checkBookingAvailability: mocks.checkBookingAvailability,
    listAssignments: mocks.listAssignments,
    assignStaff: mocks.assignStaff,
    replaceStaff: mocks.replaceStaff,
  },
}));

import { GET as availListRoute, POST as availCreateRoute } from "@/app/api/admin/availability/route";
import {
  PATCH as availUpdateRoute,
  DELETE as availDeleteRoute,
} from "@/app/api/admin/availability/[id]/route";
import { GET as bookingAvailRoute } from "@/app/api/admin/bookings/[id]/availability/route";
import {
  GET as assignListRoute,
  POST as assignCreateRoute,
} from "@/app/api/admin/bookings/[id]/assignments/route";
import { POST as assignReplaceRoute } from "@/app/api/admin/bookings/[id]/assignments/replace/route";

const SAMPLE_ID = "550e8400-e29b-41d4-a716-446655440000";
const STAFF_ID = "550e8400-e29b-41d4-a716-446655440001";
const STAFF_ID_2 = "550e8400-e29b-41d4-a716-446655440002";

describe("IST interval & Stage 3 schemas", () => {
  it("parses 12h and 24h times and computes IST booking intervals accurately", () => {
    expect(parseTimeTo24Hour("6:30 PM")).toEqual({ hh: 18, mm: 30 });
    expect(parseTimeTo24Hour("09:15")).toEqual({ hh: 9, mm: 15 });

    const single = parseBookingEventInterval({
      eventDate: new Date("2027-03-10T00:00:00.000Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "4 hours",
    });
    expect(single.isMultiDay).toBe(false);
    expect(single.startAt.toISOString()).toBe("2027-03-10T12:30:00.000Z"); // 18:00 IST = 12:30 UTC
    expect(single.endAt.toISOString()).toBe("2027-03-10T16:30:00.000Z");

    const multi = parseBookingEventInterval({
      eventDate: new Date("2027-03-10T00:00:00.000Z"),
      endDate: new Date("2027-03-12T00:00:00.000Z"),
      startTime: "09:00",
      durationLabel: "Multiple days",
    });
    expect(multi.isMultiDay).toBe(true);
    expect(multi.startAt.toISOString()).toBe("2027-03-10T03:30:00.000Z"); // 09:00 IST
    expect(multi.endAt.toISOString()).toBe("2027-03-12T18:30:00.000Z"); // 00:00 IST on 2027-03-13

    const midnightCrossing = parseBookingEventInterval({
      eventDate: new Date("2027-03-10T00:00:00.000Z"),
      endDate: null,
      startTime: "22:00",
      durationLabel: "4 hours",
    });
    expect(midnightCrossing.startAt.toISOString()).toBe("2027-03-10T16:30:00.000Z");
    expect(midnightCrossing.endAt.toISOString()).toBe("2027-03-10T20:30:00.000Z");

    expect(() =>
      parseBookingEventInterval({
        eventDate: new Date("2027-03-10T00:00:00.000Z"),
        endDate: null,
        startTime: "evening",
        durationLabel: "4 hours",
      }),
    ).toThrowError(InvalidBookingIntervalError);

    expect(() =>
      parseBookingEventInterval({
        eventDate: new Date("2027-03-10T00:00:00.000Z"),
        endDate: null,
        startTime: "18:00",
        durationLabel: "Multiple days",
      }),
    ).toThrowError(InvalidBookingIntervalError);
  });

  it("detects overlapping vs touching intervals correctly", () => {
    const a1 = parseAvailabilityInterval({
      date: "2027-03-10",
      isFullDay: false,
      startTime: "09:00",
      endTime: "13:00",
    });
    const touching = parseAvailabilityInterval({
      date: "2027-03-10",
      isFullDay: false,
      startTime: "13:00",
      endTime: "17:00",
    });
    const overlapping = parseAvailabilityInterval({
      date: "2027-03-10",
      isFullDay: false,
      startTime: "12:00",
      endTime: "15:00",
    });

    expect(intervalsOverlap(a1.startAt, a1.endAt, touching.startAt, touching.endAt)).toBe(false);
    expect(intervalsOverlap(a1.startAt, a1.endAt, overlapping.startAt, overlapping.endAt)).toBe(true);
  });

  it("validates availability and rejects invalid date/time ranges", () => {
    const fullDay = parseAdminAvailabilityCreate({
      staffProfileId: STAFF_ID,
      date: "2027-03-15",
      isFullDay: true,
      reason: "Personal commitment",
    });
    expect(fullDay.isFullDay).toBe(true);

    expect(() =>
      parseAdminAvailabilityCreate({
        staffProfileId: STAFF_ID,
        date: "2027-03-15",
        isFullDay: false,
        startTime: "18:00",
        endTime: "14:00",
      }),
    ).toThrowError(AppError);

    expect(() =>
      parseAdminAvailabilityCreate({
        staffProfileId: STAFF_ID,
        date: "2027-03-15",
        endDate: "2027-03-14",
        isFullDay: true,
      }),
    ).toThrowError(AppError);
  });

  it("validates assign and replace staff schemas", () => {
    const assign = parseAdminAssignStaff({
      staffIds: [STAFF_ID, STAFF_ID_2],
      markStaffAssigned: true,
    });
    expect(assign.staffIds).toHaveLength(2);

    const replace = parseAdminReplaceStaff({
      assignmentId: SAMPLE_ID,
      replacementStaffId: STAFF_ID_2,
      reason: "Medical emergency",
    });
    expect(replace.reason).toBe("Medical emergency");
  });
});

describe("Stage 3 admin routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1" });
    mocks.assertAllowedOrigin.mockReturnValue(undefined);
    mocks.listAvailability.mockResolvedValue({ items: [], staffOptions: [] });
    mocks.createAvailability.mockResolvedValue({ id: SAMPLE_ID });
    mocks.updateAvailability.mockResolvedValue({ id: SAMPLE_ID });
    mocks.cancelAvailability.mockResolvedValue({ id: SAMPLE_ID, isActive: false });
    mocks.checkBookingAvailability.mockResolvedValue({ bookingId: SAMPLE_ID, staff: [] });
    mocks.listAssignments.mockResolvedValue({ bookingId: SAMPLE_ID, activeAssignments: [], historyAssignments: [] });
    mocks.assignStaff.mockResolvedValue({ bookingId: SAMPLE_ID, activeAssignments: [], historyAssignments: [] });
    mocks.replaceStaff.mockResolvedValue({ bookingId: SAMPLE_ID, activeAssignments: [], historyAssignments: [] });
  });

  it("enforces fail-closed real requireAdmin guard on all Stage 3 endpoints", async () => {
    const actualGuard = await vi.importActual<typeof import("@/server/auth/admin-guard")>(
      "@/server/auth/admin-guard",
    );
    mocks.requireAdmin.mockImplementation(actualGuard.requireAdmin);

    expect((await availListRoute(new NextRequest("http://localhost/api/admin/availability"))).status).toBe(401);
    expect(
      (
        await availCreateRoute(
          new NextRequest("http://localhost/api/admin/availability", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await availUpdateRoute(
          new NextRequest(`http://localhost/api/admin/availability/${SAMPLE_ID}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await availDeleteRoute(
          new NextRequest(`http://localhost/api/admin/availability/${SAMPLE_ID}`, { method: "DELETE" }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await bookingAvailRoute(
          new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/availability`),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await assignListRoute(
          new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/assignments`),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await assignCreateRoute(
          new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/assignments`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await assignReplaceRoute(
          new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/assignments/replace`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) },
        )
      ).status,
    ).toBe(401);
  });

  it("enforces origin guard (403) and returns 200/201 when authorized", async () => {
    mocks.assertAllowedOrigin.mockImplementationOnce(() => {
      throw forbidden();
    });
    const forbiddenRes = await assignCreateRoute(
      new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/assignments`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ staffIds: [STAFF_ID] }),
      }),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    expect(forbiddenRes.status).toBe(403);

    const okAvail = await bookingAvailRoute(
      new NextRequest(`http://localhost/api/admin/bookings/${SAMPLE_ID}/availability`),
      { params: Promise.resolve({ id: SAMPLE_ID }) },
    );
    expect(okAvail.status).toBe(200);
  });
});

describe("intervalsOverlapWithBuffer (1-hour booking buffer)", () => {
  const existing = parseBookingEventInterval({
    eventDate: new Date("2027-12-18T00:00:00.000Z"),
    endDate: null,
    startTime: "18:00",
    durationLabel: "4 hours",
  }); // 18:00 - 22:00 IST on 18 Dec

  const intervalFor = (dateIso: string, startTime: string, durationLabel = "4 hours") =>
    parseBookingEventInterval({
      eventDate: new Date(`${dateIso}T00:00:00.000Z`),
      endDate: null,
      startTime,
      durationLabel,
    });

  it("conflicts at 1 hour before, inside buffer before, exact overlap, inside buffer after, and 1 hour after", () => {
    expect(BOOKING_BUFFER_MS).toBe(60 * 60 * 1000);

    // Ends exactly at 5 PM (1 hour before 6 PM)
    const endsAt5Pm = intervalFor("2027-12-18", "13:00", "4 hours");
    expect(
      intervalsOverlapWithBuffer(endsAt5Pm.startAt, endsAt5Pm.endAt, existing.startAt, existing.endAt),
    ).toBe(true);

    // Inside buffer before (ends at 5:30 PM)
    const insideBefore = intervalFor("2027-12-18", "13:30", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        insideBefore.startAt,
        insideBefore.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(true);

    // Exact overlap (6 PM - 10 PM)
    expect(
      intervalsOverlapWithBuffer(existing.startAt, existing.endAt, existing.startAt, existing.endAt),
    ).toBe(true);

    // Inside buffer after (starts at 10:30 PM)
    const insideAfter = intervalFor("2027-12-18", "22:30", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        insideAfter.startAt,
        insideAfter.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(true);

    // Starts exactly at 11 PM (1 hour after 10 PM)
    const startsAt11Pm = intervalFor("2027-12-18", "23:00", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        startsAt11Pm.startAt,
        startsAt11Pm.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(true);
  });

  it("allows >1h gaps before/after and same clock time on different calendar dates", () => {
    const moreThan1HrBefore = intervalFor("2027-12-18", "12:59", "4 hours"); // ends 16:59 IST
    expect(
      intervalsOverlapWithBuffer(
        moreThan1HrBefore.startAt,
        moreThan1HrBefore.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(false);

    const moreThan1HrAfter = intervalFor("2027-12-18", "23:01", "4 hours"); // starts 23:01 IST
    expect(
      intervalsOverlapWithBuffer(
        moreThan1HrAfter.startAt,
        moreThan1HrAfter.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(false);

    const nextDaySameClockTime = intervalFor("2027-12-19", "18:00", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        nextDaySameClockTime.startAt,
        nextDaySameClockTime.endAt,
        existing.startAt,
        existing.endAt,
      ),
    ).toBe(false);
  });

  it("detects overlap and buffer conflicts across midnight", () => {
    const midnightExisting = intervalFor("2027-12-18", "22:00", "4 hours"); // 22:00 Dec 18 -> 02:00 Dec 19
    const withinAfterBuffer = intervalFor("2027-12-19", "02:30", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        withinAfterBuffer.startAt,
        withinAfterBuffer.endAt,
        midnightExisting.startAt,
        midnightExisting.endAt,
      ),
    ).toBe(true);

    const outsideAfterBuffer = intervalFor("2027-12-19", "03:01", "4 hours");
    expect(
      intervalsOverlapWithBuffer(
        outsideAfterBuffer.startAt,
        outsideAfterBuffer.endAt,
        midnightExisting.startAt,
        midnightExisting.endAt,
      ),
    ).toBe(false);
  });
});
