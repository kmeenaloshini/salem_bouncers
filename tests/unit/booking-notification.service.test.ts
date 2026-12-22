import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/server/config/env";
import {
  buildBookingCustomerAcknowledgementEmail,
  buildBookingEmail,
} from "@/server/notifications/email/templates/booking-notification";

const repo = vi.hoisted(() => ({
  claimNext: vi.fn(),
  loadEmailData: vi.fn(),
  markSent: vi.fn(),
  markFailed: vi.fn(),
  abandonExhausted: vi.fn(),
  claimNextCustomerAck: vi.fn(),
  markCustomerAckSent: vi.fn(),
  markCustomerAckFailed: vi.fn(),
  abandonExhaustedCustomerAcks: vi.fn(),
}));

const provider = vi.hoisted(() => ({
  name: "smtp",
  send: vi.fn(),
}));

vi.mock("@/server/notifications/booking-notification.repository", () => ({
  bookingNotificationRepository: repo,
}));
vi.mock("@/server/notifications/email/provider-factory", () => ({
  getEmailProvider: () => provider,
}));

import {
  dispatchBookingCustomerAck,
  dispatchBookingInline,
  dispatchBookingNotification,
  dispatchDueBookingNotifications,
  resolveBookingTrackingUrl,
} from "@/server/notifications/booking-notification.service";

const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() };
const sampleEmail = {
  referenceNumber: "SB-BKG-001001",
  bookingModel: "CONSULTANCY" as const,
  fullName: "Arun <script>alert(1)</script>",
  normalizedPhone: "+919876543210",
  email: "arun@example.com",
  eventType: "Wedding",
  eventDate: new Date("2099-12-20T00:00:00Z"),
  endDate: null,
  startTime: "18:00",
  durationLabel: "6 hours",
  venue: "Salem Hall",
  staffCount: 2,
  notes: "VIP gate",
  submittedAt: new Date("2026-12-14T10:00:00Z"),
  services: ["Wedding Events"],
  selectedStaff: ["Arjun K."],
  selectedPackages: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.abandonExhausted.mockResolvedValue(0);
  repo.abandonExhaustedCustomerAcks.mockResolvedValue(0);
  repo.claimNextCustomerAck.mockResolvedValue(null);
});

afterEach(() => {
  delete process.env.APP_BASE_URL;
  delete process.env.ALLOWED_ORIGINS;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.SMTP_HOST;
  delete process.env.EMAIL_FROM;
  delete process.env.BUSINESS_NOTIFICATION_EMAILS;
  delete process.env.EMAIL_SEND_INLINE;
  delete process.env.CRON_SECRET;
  resetEnvCache();
});

describe("buildBookingEmail", () => {
  it("escapes HTML and puts only reference number in subject", () => {
    const built = buildBookingEmail(sampleEmail, "Salem Bouncers");
    expect(built.subject).toBe("New booking request SB-BKG-001001");
    expect(built.html).not.toContain("<script>");
    expect(built.html).toContain("&lt;script&gt;");
    expect(built.replyTo).toBe("arun@example.com");
  });
});

describe("buildBookingCustomerAcknowledgementEmail", () => {
  it("builds exact subject, message, and unprefilled tracking link with escaped HTML", () => {
    const trackingUrl = "https://salembouncers.example/customer/track";
    const built = buildBookingCustomerAcknowledgementEmail(
      { fullName: "Arun <script>alert(1)</script>", referenceNumber: "SB-BKG-001001" },
      trackingUrl,
    );

    expect(built.subject).toBe("Your Salem Bouncers Booking Request Has Been Received");
    expect(built.text).toContain("Hello Arun <script>alert(1)</script>,");
    expect(built.text).toContain("Your Booking Reference: SB-BKG-001001");
    expect(built.text).toContain(
      "Please note: Your booking is not yet confirmed. It will be confirmed only after our team contacts you.",
    );
    expect(built.text).toContain("Track Your Booking:\nhttps://salembouncers.example/customer/track");
    expect(built.text).not.toContain("?ref=");
    expect(built.html).not.toContain("<script>");
    expect(built.html).toContain("&lt;script&gt;");
    expect(built.html).toContain('href="https://salembouncers.example/customer/track"');
  });
});

describe("resolveBookingTrackingUrl", () => {
  it("uses APP_BASE_URL, falls back to ALLOWED_ORIGINS[0], or uses relative path", () => {
    expect(
      resolveBookingTrackingUrl({ APP_BASE_URL: "https://app.example.com", ALLOWED_ORIGINS: ["https://other.example.com"] }),
    ).toBe("https://app.example.com/customer/track");
    expect(
      resolveBookingTrackingUrl({ APP_BASE_URL: undefined, ALLOWED_ORIGINS: ["https://other.example.com"] }),
    ).toBe("https://other.example.com/customer/track");
    expect(resolveBookingTrackingUrl({ APP_BASE_URL: undefined, ALLOWED_ORIGINS: undefined })).toBe(
      "/customer/track",
    );
  });
});

describe("dispatchDueBookingNotifications", () => {
  it("isolates per-booking failures and ignores stale attempts", async () => {
    repo.claimNext
      .mockResolvedValueOnce({ id: "b-1", attempt: 1 })
      .mockResolvedValueOnce({ id: "b-2", attempt: 1 })
      .mockResolvedValueOnce(null);

    repo.loadEmailData
      .mockRejectedValueOnce(new Error("db read glitch"))
      .mockResolvedValueOnce(sampleEmail);
    repo.markFailed.mockResolvedValueOnce("FAILED");
    provider.send.mockResolvedValue({ providerMessageId: "msg-2" });
    repo.markSent.mockResolvedValueOnce(true);

    const summary = await dispatchDueBookingNotifications({ log });
    expect(summary).toMatchObject({ processed: 2, sent: 1, failed: 1 });
  });

  it("dispatches admin notification and customer acknowledgement independently via dispatchBookingInline", async () => {
    process.env.APP_BASE_URL = "https://bookings.example.com";
    process.env.EMAIL_PROVIDER = "smtp";
    process.env.SMTP_HOST = "smtp-relay.brevo.com";
    process.env.EMAIL_FROM = "Salem Bouncers <noreply@example.com>";
    process.env.BUSINESS_NOTIFICATION_EMAILS = "admin@example.com";
    process.env.EMAIL_SEND_INLINE = "true";
    process.env.CRON_SECRET = "c".repeat(32);
    resetEnvCache();

    repo.claimNext.mockResolvedValueOnce({ id: "b-ack-1", attempt: 1 });
    repo.claimNextCustomerAck.mockResolvedValueOnce({ id: "b-ack-1", attempt: 1 });
    repo.loadEmailData.mockResolvedValue(sampleEmail);
    provider.send
      .mockResolvedValueOnce({ providerMessageId: "admin-msg-1" })
      .mockResolvedValueOnce({ providerMessageId: "cust-msg-1" });
    repo.markSent.mockResolvedValueOnce(true);
    repo.markCustomerAckSent.mockResolvedValueOnce(true);

    await dispatchBookingInline("b-ack-1", log);

    expect(provider.send).toHaveBeenCalledTimes(2);
    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["arun@example.com"],
        subject: "Your Salem Bouncers Booking Request Has Been Received",
        idempotencyKey: "booking-ack-b-ack-1",
      }),
    );
    const ackCall = provider.send.mock.calls.find((c) => c[0]?.idempotencyKey === "booking-ack-b-ack-1")?.[0];
    expect(ackCall?.text).toContain("https://bookings.example.com/customer/track");
    expect(ackCall?.text).not.toContain("?ref=");
    expect(repo.markSent).toHaveBeenCalledWith("b-ack-1", 1, "admin-msg-1");
    expect(repo.markCustomerAckSent).toHaveBeenCalledWith("b-ack-1", 1, "cust-msg-1");
  });

  it("retries failed customer acknowledgement independently without resending already-sent admin notification", async () => {
    repo.claimNext.mockResolvedValue(null); // admin notification already SENT
    repo.claimNextCustomerAck
      .mockResolvedValueOnce({ id: "b-ack-retry", attempt: 1 })
      .mockResolvedValueOnce({ id: "b-ack-retry", attempt: 2 })
      .mockResolvedValueOnce(null);
    repo.loadEmailData.mockResolvedValue(sampleEmail);
    provider.send
      .mockRejectedValueOnce(new Error("temporary smtp error"))
      .mockResolvedValueOnce({ providerMessageId: "cust-msg-retry-2" });
    repo.markCustomerAckFailed.mockResolvedValueOnce("FAILED");
    repo.markCustomerAckSent.mockResolvedValueOnce(true);

    const firstAttempt = await dispatchBookingCustomerAck("b-ack-retry", log);
    expect(firstAttempt).toBe("failed");
    expect(repo.markCustomerAckFailed).toHaveBeenCalledWith(
      expect.objectContaining({ id: "b-ack-retry", attempt: 1, error: "temporary smtp error" }),
    );
    expect(repo.markSent).not.toHaveBeenCalled();

    const retrySummary = await dispatchDueBookingNotifications({ log });
    expect(retrySummary.processed).toBe(0); // admin not re-claimed or re-sent
    expect(retrySummary.customerAck).toMatchObject({ processed: 1, sent: 1, failed: 0 });
    expect(provider.send).toHaveBeenCalledTimes(2);
    expect(provider.send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        to: ["arun@example.com"],
        idempotencyKey: "booking-ack-b-ack-retry",
      }),
    );

    // Subsequent retry does not resend once customerAckStatus is SENT
    const thirdRun = await dispatchBookingCustomerAck("b-ack-retry", log);
    expect(thirdRun).toBe("not_due");
  });

  it("marks blank email rows without sending customer acknowledgement", async () => {
    repo.claimNextCustomerAck.mockResolvedValueOnce({ id: "b-no-email", attempt: 1 });
    repo.loadEmailData.mockResolvedValueOnce({ ...sampleEmail, email: "   " });
    repo.markCustomerAckSent.mockResolvedValueOnce(true);

    const outcome = await dispatchBookingCustomerAck("b-no-email", log);
    expect(outcome).toBe("missing");
    expect(provider.send).not.toHaveBeenCalled();
    expect(repo.markCustomerAckSent).toHaveBeenCalledWith("b-no-email", 1, undefined);
  });
});
