import { beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
  claimNext: vi.fn(),
  loadEmailData: vi.fn(),
  markSent: vi.fn(),
  markFailed: vi.fn(),
  abandonExhausted: vi.fn(),
  claimNextCustomerAck: vi.fn(),
  markCustomerAckSent: vi.fn(),
  markCustomerAckFailed: vi.fn(),
  abandonExhaustedCustomerAck: vi.fn(),
}));

const provider = vi.hoisted(() => ({
  name: "resend",
  send: vi.fn(),
}));

const rateLimit = vi.hoisted(() => ({
  deleteExpiredBuckets: vi.fn(),
}));

vi.mock("@/server/notifications/notification.repository", () => ({ notificationRepository: repo }));
vi.mock("@/server/notifications/email/provider-factory", () => ({
  getEmailProvider: () => provider,
}));
vi.mock("@/server/rate-limit/rate-limiter", () => rateLimit);

import {
  dispatchDueNotifications,
  dispatchEnquiryNotification,
} from "@/server/notifications/notification.service";

const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() };
const emailRow = {
  referenceNumber: "SB-ENQ-001001",
  fullName: "Arun Kumar",
  normalizedPhone: "+919876543210",
  email: "arun@example.com",
  message: "Need bouncers",
  submittedAt: new Date("2026-12-11T10:00:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.abandonExhausted.mockResolvedValue(0);
  repo.abandonExhaustedCustomerAck.mockResolvedValue(0);
  repo.claimNextCustomerAck.mockResolvedValue(null);
  rateLimit.deleteExpiredBuckets.mockResolvedValue(0);
});

describe("dispatchDueNotifications", () => {
  it("isolates per-enquiry failures so one DB failure does not abort the batch", async () => {
    repo.claimNext
      .mockResolvedValueOnce({ id: "enq-1", attempt: 1 })
      .mockResolvedValueOnce({ id: "enq-2", attempt: 1 })
      .mockResolvedValueOnce(null);

    repo.loadEmailData
      .mockRejectedValueOnce(new Error("transient db read error"))
      .mockResolvedValueOnce(emailRow);
    repo.markFailed.mockRejectedValueOnce(new Error("transient db write error"));
    provider.send.mockResolvedValueOnce({ providerMessageId: "msg-2" });
    repo.markSent.mockResolvedValueOnce(true);

    const summary = await dispatchDueNotifications({ log });

    expect(summary).toMatchObject({ processed: 2, sent: 1, failed: 1, abandoned: 0 });
    expect(repo.markSent).toHaveBeenCalledWith("enq-2", 1, "msg-2");
  });

  it("ignores stale attempt outcomes without incrementing sent or failed counts", async () => {
    repo.claimNext
      .mockResolvedValueOnce({ id: "enq-1", attempt: 1 })
      .mockResolvedValueOnce({ id: "enq-2", attempt: 1 })
      .mockResolvedValueOnce(null);

    repo.loadEmailData.mockResolvedValue(emailRow);
    provider.send
      .mockResolvedValueOnce({ providerMessageId: "msg-1" })
      .mockRejectedValueOnce(new Error("timeout"));
    repo.markSent.mockResolvedValueOnce(false);
    repo.markFailed.mockResolvedValueOnce("STALE");

    const summary = await dispatchDueNotifications({ log });

    expect(summary).toMatchObject({ processed: 2, sent: 0, failed: 0, abandoned: 0 });
  });

  it("sends both business notification and customer acknowledgement when email is provided, with independent retry", async () => {
    repo.claimNext.mockResolvedValueOnce({ id: "enq-1", attempt: 1 });
    repo.claimNextCustomerAck.mockResolvedValueOnce({ id: "enq-1", attempt: 1 });
    repo.loadEmailData.mockResolvedValue(emailRow);
    provider.send
      .mockResolvedValueOnce({ providerMessageId: "biz-1" })
      .mockRejectedValueOnce(new Error("customer inbox timeout"));
    repo.markSent.mockResolvedValueOnce(true);
    repo.markCustomerAckFailed.mockResolvedValueOnce("FAILED");

    const outcome = await dispatchEnquiryNotification("enq-1", log as never);
    expect(outcome).toBe("sent");
    expect(repo.markSent).toHaveBeenCalledWith("enq-1", 1, "biz-1");
    expect(repo.markCustomerAckFailed).toHaveBeenCalledTimes(1);

    // Retry only retries customer ack without duplicating business notification
    repo.claimNext.mockResolvedValueOnce(null);
    repo.claimNextCustomerAck
      .mockResolvedValueOnce({ id: "enq-1", attempt: 2 })
      .mockResolvedValueOnce(null);
    provider.send.mockResolvedValueOnce({ providerMessageId: "ack-2" });
    repo.markCustomerAckSent.mockResolvedValueOnce(true);

    const retrySummary = await dispatchDueNotifications({ log });
    expect(retrySummary.sent).toBe(0);
    expect(retrySummary.customerAck?.sent).toBe(1);
    expect(provider.send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        to: ["arun@example.com"],
        idempotencyKey: "enquiry-customer-ack-enq-1",
      }),
    );
  });

  it("skips customer acknowledgement when email is omitted", async () => {
    repo.claimNext.mockResolvedValueOnce({ id: "enq-no-email", attempt: 1 });
    repo.claimNextCustomerAck.mockResolvedValueOnce(null);
    repo.loadEmailData.mockResolvedValueOnce({ ...emailRow, email: null });
    provider.send.mockResolvedValueOnce({ providerMessageId: "biz-no-email" });
    repo.markSent.mockResolvedValueOnce(true);

    const outcome = await dispatchEnquiryNotification("enq-no-email", log as never);
    expect(outcome).toBe("sent");
    expect(provider.send).toHaveBeenCalledTimes(1);
    expect(repo.markCustomerAckSent).not.toHaveBeenCalled();
  });
});
