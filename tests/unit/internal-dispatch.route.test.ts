import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getEnv: vi.fn(),
  dispatchDueNotifications: vi.fn(),
  dispatchDueBookingNotifications: vi.fn(),
}));

vi.mock("@/server/config/env", () => ({
  getEnv: mocks.getEnv,
}));

vi.mock("@/server/notifications/notification.service", () => ({
  dispatchDueNotifications: mocks.dispatchDueNotifications,
}));

vi.mock("@/server/notifications/booking-notification.service", () => ({
  dispatchDueBookingNotifications: mocks.dispatchDueBookingNotifications,
}));

import { GET, POST } from "@/app/api/internal/notifications/dispatch/route";

describe("/api/internal/notifications/dispatch", () => {
  const validSecret = "test-cron-secret-value-at-least-32-chars";

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getEnv.mockReturnValue({
      NODE_ENV: "production",
      ALLOWED_ORIGINS: ["https://salembouncers.example"],
      CRON_SECRET: validSecret,
    });
    mocks.dispatchDueNotifications.mockResolvedValue({ processed: 0, sent: 0, failed: 0 });
    mocks.dispatchDueBookingNotifications.mockResolvedValue({ processed: 0, sent: 0, failed: 0 });
  });

  it("allows valid CRON_SECRET Bearer requests without an Origin header", async () => {
    const req = new NextRequest("http://localhost/api/internal/notifications/dispatch", {
      method: "POST",
      headers: { authorization: `Bearer ${validSecret}` },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mocks.dispatchDueNotifications).toHaveBeenCalledTimes(1);
    expect(mocks.dispatchDueBookingNotifications).toHaveBeenCalledTimes(1);
  });

  it("rejects missing or invalid CRON_SECRET without an Origin header with 401", async () => {
    const missing = await GET(new NextRequest("http://localhost/api/internal/notifications/dispatch"));
    expect(missing.status).toBe(401);

    const invalid = await POST(
      new NextRequest("http://localhost/api/internal/notifications/dispatch", {
        method: "POST",
        headers: { authorization: "Bearer wrong-cron-secret-value-1234567890" },
      }),
    );
    expect(invalid.status).toBe(401);
    expect(mocks.dispatchDueNotifications).not.toHaveBeenCalled();
  });
});
