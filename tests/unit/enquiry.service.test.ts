import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/server/lib/errors";
import { DuplicateIdempotencyKeyError } from "@/server/modules/enquiries/enquiry.errors";

const repo = vi.hoisted(() => ({
  findByIdempotencyKey: vi.fn(),
  create: vi.fn(),
}));
const rateLimit = vi.hoisted(() => ({
  enforcePhoneRateLimit: vi.fn(),
  hashIdentifier: vi.fn((_kind: string, value: string) => `hash:${value}`),
}));
const notifications = vi.hoisted(() => ({ dispatchInline: vi.fn() }));

vi.mock("@/server/modules/enquiries/enquiry.repository", () => ({ enquiryRepository: repo }));
vi.mock("@/server/rate-limit/enquiry-rate-limit", () => rateLimit);
vi.mock("@/server/notifications/notification.service", () => notifications);

import { computeFingerprint, enquiryService } from "@/server/modules/enquiries/enquiry.service";
import { parseEnquiryInput } from "@/server/modules/enquiries/enquiry.schema";

const body = { fullName: "Arun Kumar", countryIso: "IN", mobileNumber: "9876543210", consent: true };
const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() };
const ctx = { idempotencyKey: "key-key-key-key-key-1", ipHash: "iphash", userAgent: "ua", log };
const receipt = { id: "id-1", referenceNumber: "SB-ENQ-001001", submittedAt: new Date("2026-12-11T10:00:00Z") };

beforeEach(() => {
  vi.clearAllMocks();
  repo.findByIdempotencyKey.mockResolvedValue(null);
  repo.create.mockResolvedValue(receipt);
  notifications.dispatchInline.mockResolvedValue(undefined);
});

describe("enquiryService.submit", () => {
  it("saves first, then triggers the email attempt", async () => {
    const order: string[] = [];
    repo.create.mockImplementation(async () => {
      order.push("save");
      return receipt;
    });
    notifications.dispatchInline.mockImplementation(async () => {
      order.push("email");
    });

    const outcome = await enquiryService.submit(body, ctx);

    expect(order).toEqual(["save", "email"]);
    expect(outcome).toMatchObject({ kind: "created", receipt: { referenceNumber: "SB-ENQ-001001" } });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ normalizedPhone: "+919876543210", countryCallingCode: "+91" }),
    );
  });

  it("still returns success when the email step blows up", async () => {
    notifications.dispatchInline.mockRejectedValue(new Error("smtp down"));
    const outcome = await enquiryService.submit(body, ctx);
    expect(outcome.kind).toBe("created");
  });

  it("discards honeypot submissions without touching the database", async () => {
    const outcome = await enquiryService.submit({ ...body, website: "http://spam" }, ctx);
    expect(outcome).toEqual({ kind: "honeypot" });
    expect(repo.create).not.toHaveBeenCalled();
    expect(notifications.dispatchInline).not.toHaveBeenCalled();
  });

  it("replays the original result for the same key and same content", async () => {
    const fingerprint = computeFingerprint(parseEnquiryInput(body));
    repo.findByIdempotencyKey.mockResolvedValue({ ...receipt, requestFingerprint: fingerprint });

    const outcome = await enquiryService.submit(body, ctx);

    expect(outcome.kind).toBe("replayed");
    expect(repo.create).not.toHaveBeenCalled();
    expect(rateLimit.enforcePhoneRateLimit).not.toHaveBeenCalled();
  });

  it("returns 409 when a key is reused with different content", async () => {
    repo.findByIdempotencyKey.mockResolvedValue({ ...receipt, requestFingerprint: "different" });
    await expect(enquiryService.submit(body, ctx)).rejects.toMatchObject({
      status: 409,
      code: "IDEMPOTENCY_CONFLICT",
    });
  });

  it("resolves an idempotency race by returning the winner's result", async () => {
    const fingerprint = computeFingerprint(parseEnquiryInput(body));
    repo.findByIdempotencyKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...receipt, requestFingerprint: fingerprint });
    repo.create.mockRejectedValue(new DuplicateIdempotencyKeyError());

    const outcome = await enquiryService.submit(body, ctx);
    expect(outcome.kind).toBe("replayed");
  });

  it("allows a genuine new enquiry from the same customer (different key)", async () => {
    await enquiryService.submit(body, ctx);
    await enquiryService.submit(body, { ...ctx, idempotencyKey: "key-key-key-key-key-2" });
    expect(repo.create).toHaveBeenCalledTimes(2);
  });

  it("propagates validation errors as 422 and saves nothing", async () => {
    await expect(enquiryService.submit({ ...body, consent: false }, ctx)).rejects.toBeInstanceOf(AppError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("propagates a rate-limit rejection before saving", async () => {
    rateLimit.enforcePhoneRateLimit.mockRejectedValue(new AppError("RATE_LIMITED", 429, "slow down"));
    await expect(enquiryService.submit(body, ctx)).rejects.toMatchObject({ status: 429 });
    expect(repo.create).not.toHaveBeenCalled();
  });
});
