import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const sendMail = vi.fn().mockResolvedValue({ messageId: "msg-1" });
  const close = vi.fn();
  const createTransport = vi.fn(() => ({ sendMail, close }));
  return { sendMail, close, createTransport };
});

vi.mock("nodemailer", () => ({
  default: { createTransport: mocks.createTransport },
}));

import {
  createSmtpProvider,
  resetSmtpTransportForTests,
} from "@/server/notifications/email/providers/smtp";

const baseConfig = {
  host: "smtp.example.com",
  port: 587,
  secure: false,
  user: "mailer",
  password: "password-1",
  from: "Salem Bouncers <no-reply@example.com>",
  timeoutMs: 5000,
};

const sampleMessage = {
  to: ["owner@example.com"],
  subject: "Enquiry SB-ENQ-001001",
  text: "hello",
  html: "<p>hello</p>",
};

describe("createSmtpProvider", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    resetSmtpTransportForTests();
    vi.clearAllMocks();
  });

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
  });

  it("rebuilds transport when password or timeout changes and closes idle old transports", async () => {
    await createSmtpProvider(baseConfig).send(sampleMessage);
    await createSmtpProvider(baseConfig).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenCalledTimes(1);
    expect(mocks.close).not.toHaveBeenCalled();

    await createSmtpProvider({ ...baseConfig, password: "password-2" }).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenCalledTimes(2);
    expect(mocks.close).toHaveBeenCalledTimes(1);

    await createSmtpProvider({ ...baseConfig, password: "password-2", timeoutMs: 8000 }).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenCalledTimes(3);
    expect(mocks.close).toHaveBeenCalledTimes(2);
  });

  it("defers closing a replaced transport until its in-flight sends complete", async () => {
    let resolveInFlight!: (value: { messageId: string }) => void;
    mocks.sendMail.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInFlight = resolve;
        }),
    );

    const inFlightPromise = createSmtpProvider({ ...baseConfig, password: "password-in-flight" }).send(sampleMessage);
    await createSmtpProvider({ ...baseConfig, password: "password-next" }).send(sampleMessage);

    // Old transport has an active send, so it must not be closed yet.
    expect(mocks.close).not.toHaveBeenCalled();

    resolveInFlight({ messageId: "done" });
    await inFlightPromise;

    // Now that the in-flight send finished, the retired transport is closed.
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it("enforces requireTLS for authenticated SMTP and production, but allows unauthenticated local dev", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    await createSmtpProvider({ ...baseConfig, user: undefined, password: undefined }).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenLastCalledWith(
      expect.objectContaining({
        requireTLS: false,
        tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      }),
    );

    await createSmtpProvider(baseConfig).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenLastCalledWith(
      expect.objectContaining({
        requireTLS: true,
        tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      }),
    );

    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    await createSmtpProvider({ ...baseConfig, user: undefined, password: undefined }).send(sampleMessage);
    expect(mocks.createTransport).toHaveBeenLastCalledWith(
      expect.objectContaining({
        requireTLS: true,
        tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      }),
    );
  });
});
