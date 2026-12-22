import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";
import { DuplicateBookingIdempotencyKeyError } from "@/server/modules/bookings/booking.errors";
import { parseBookingInput } from "@/server/modules/bookings/booking.schema";

const repo = vi.hoisted(() => ({
  getCatalog: vi.fn(),
  findByIdempotencyKey: vi.fn(),
  create: vi.fn(),
  findForTracking: vi.fn(),
}));

const rateLimit = vi.hoisted(() => ({
  enforceBookingPhoneRateLimit: vi.fn(),
  enforceBookingTrackRateLimit: vi.fn(),
  hashBookingIdentifier: vi.fn((_k: string, v: string) => `hash:${v}`),
}));

const notify = vi.hoisted(() => ({
  dispatchBookingInline: vi.fn(),
}));

vi.mock("@/server/modules/bookings/booking.repository", () => ({ bookingRepository: repo }));
vi.mock("@/server/rate-limit/booking-rate-limit", () => rateLimit);
vi.mock("@/server/notifications/booking-notification.service", () => notify);

import { bookingService, computeBookingFingerprint } from "@/server/modules/bookings/booking.service";

const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() };
const ctx = { idempotencyKey: "bkg-key-1234567890", ipHash: "iphash", userAgent: "ua", log };
const body = {
  fullName: "Arun Kumar",
  countryIso: "IN",
  mobileNumber: "9876543210",
  email: "arun@example.com",
  bookingModel: "CONSULTANCY",
  eventType: "Wedding",
  eventDate: "2099-12-20",
  startTime: "18:00",
  duration: "6 hours",
  venue: "Salem Convention Hall",
  staffCount: 2,
  serviceSlugs: ["wedding-events"],
  selectedStaffIds: [],
};

const receipt = {
  id: "bkg-1",
  referenceNumber: "SB-BKG-001001",
  bookingModel: "CONSULTANCY" as const,
  status: "PENDING" as const,
  submittedAt: new Date("2026-12-14T10:00:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.findByIdempotencyKey.mockResolvedValue(null);
  repo.create.mockResolvedValue(receipt);
  notify.dispatchBookingInline.mockResolvedValue(undefined);
});

describe("bookingService.submit", () => {
  it("persists booking first and tolerates inline notification failures", async () => {
    notify.dispatchBookingInline.mockRejectedValueOnce(new Error("smtp down"));
    const outcome = await bookingService.submit(body, ctx);
    expect(outcome).toMatchObject({ kind: "created", receipt: { referenceNumber: "SB-BKG-001001" } });
    expect(repo.create).toHaveBeenCalledTimes(1);
  });

  it("replays duplicate submission and rejects mismatched idempotency reuse", async () => {
    const fingerprint = computeBookingFingerprint(parseBookingInput(body));
    repo.findByIdempotencyKey.mockResolvedValueOnce({ ...receipt, requestFingerprint: fingerprint });
    const replayed = await bookingService.submit(body, ctx);
    expect(replayed.kind).toBe("replayed");
    expect(repo.create).not.toHaveBeenCalled();

    repo.findByIdempotencyKey.mockResolvedValueOnce({ ...receipt, requestFingerprint: "different" });
    await expect(bookingService.submit(body, ctx)).rejects.toMatchObject({ status: 409 });
  });

  it("resolves idempotency race via DuplicateBookingIdempotencyKeyError", async () => {
    const fingerprint = computeBookingFingerprint(parseBookingInput(body));
    repo.findByIdempotencyKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...receipt, requestFingerprint: fingerprint });
    repo.create.mockRejectedValueOnce(new DuplicateBookingIdempotencyKeyError());
    const outcome = await bookingService.submit(body, ctx);
    expect(outcome.kind).toBe("replayed");
  });
});

describe("bookingService.track", () => {
  it("returns tracking data with matching email and uniform 404 when email/reference do not match", async () => {
    repo.findForTracking.mockResolvedValueOnce({
      referenceNumber: "SB-BKG-001001",
      bookingModel: "CONSULTANCY",
      status: "UNDER_REVIEW",
      statusUpdatedAt: new Date("2026-12-14T12:00:00Z"),
      submittedAt: new Date("2026-12-14T10:00:00Z"),
      eventType: "Wedding",
      eventDate: new Date("2099-12-20T00:00:00Z"),
      endDate: null,
      startTime: "18:00",
      durationLabel: "6 hours",
      venue: "Salem Convention Hall",
      staffCount: 2,
      services: [{ serviceNameSnapshot: "Wedding Events" }],
      staffSelections: [],
      packageSelections: [],
      statusHistory: [
        {
          fromStatus: null,
          toStatus: "PENDING",
          note: "Submitted",
          createdAt: new Date("2026-12-14T10:00:00Z"),
        },
        {
          fromStatus: "PENDING",
          toStatus: "UNDER_REVIEW",
          note: "Reviewing availability",
          createdAt: new Date("2026-12-14T12:00:00Z"),
        },
      ],
    });

    const data = await bookingService.track(
      { referenceNumber: "SB-BKG-001001", email: "arun@example.com" },
      { ipHash: "iphash", log },
    );
    expect(data.status).toBe("UNDER_REVIEW");
    expect(data.statusHistory).toHaveLength(2);

    repo.findForTracking.mockResolvedValueOnce(null);
    await expect(
      bookingService.track({ referenceNumber: "SB-BKG-001001", email: "wrong@example.com" }, { ipHash: "iphash", log }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("enforces tracking rate limit", async () => {
    rateLimit.enforceBookingTrackRateLimit.mockRejectedValueOnce(new AppError("RATE_LIMITED", 429, "slow down"));
    await expect(
      bookingService.track({ referenceNumber: "SB-BKG-001001", email: "arun@example.com" }, { ipHash: "iphash", log }),
    ).rejects.toMatchObject({ status: 429 });
  });
});
