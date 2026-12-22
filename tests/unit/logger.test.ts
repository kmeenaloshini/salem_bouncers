import { afterEach, describe, expect, it, vi } from "vitest";
import { logger, scrubSensitiveString, serializeError } from "@/server/lib/logger";

describe("scrubSensitiveString", () => {
  it("redacts database URLs, bearer tokens, Resend keys and emails", () => {
    const raw =
      "Failed postgresql://admin:supersecret@db.example.com:5432/app Bearer my.jwt.token re_abc12345 user@example.com";
    const scrubbed = scrubSensitiveString(raw);
    expect(scrubbed).not.toContain("supersecret");
    expect(scrubbed).not.toContain("my.jwt.token");
    expect(scrubbed).not.toContain("re_abc12345");
    expect(scrubbed).not.toContain("user@example.com");
    expect(scrubbed).toContain("postgresql://[REDACTED]@");
    expect(scrubbed).toContain("Bearer [REDACTED]");
    expect(scrubbed).toContain("[REDACTED_KEY]");
    expect(scrubbed).toContain("[email]");
  });
});

describe("serializeError", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
  });

  it("omits raw exception messages in production and traverses nested causes safely", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const inner = Object.assign(new Error("postgresql://user:secret@host/db"), {
      name: "PrismaClientKnownRequestError",
      code: "P2010",
    });
    const outer = new Error("customer arun@example.com failed", { cause: inner });

    const serialized = serializeError(outer);
    const json = JSON.stringify(serialized);
    expect(json).not.toContain("secret");
    expect(json).not.toContain("arun@example.com");
    expect(serialized).toMatchObject({
      name: "Error",
      cause: { name: "PrismaClientKnownRequestError", code: "P2010" },
    });
    expect(serialized.detail).toBeUndefined();
  });

  it("handles circular error causes without throwing", () => {
    const err = new Error("loop") as Error & { cause?: unknown };
    err.cause = err;
    const serialized = serializeError(err);
    expect(serialized.cause).toEqual({ name: "CircularError" });
  });
});

describe("logger message sanitization", () => {
  const originalLogLevel = process.env.LOG_LEVEL;

  afterEach(() => {
    process.env.LOG_LEVEL = originalLogLevel;
    vi.restoreAllMocks();
  });

  it("sanitizes email addresses, bearer tokens and database credentials in the log message while preserving structured fields", () => {
    process.env.LOG_LEVEL = "info";
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logger.error(
      "Failed for customer@example.com with Bearer secret.jwt.token on postgresql://admin:pw123@db.internal:5432/app",
      { requestId: "req-123", status: 500 },
    );

    expect(spy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(spy.mock.calls[0][0] as string) as Record<string, unknown>;
    expect(parsed.requestId).toBe("req-123");
    expect(parsed.status).toBe(500);
    expect(parsed.msg).not.toContain("customer@example.com");
    expect(parsed.msg).not.toContain("secret.jwt.token");
    expect(parsed.msg).not.toContain("pw123");
    expect(parsed.msg).toContain("[email]");
    expect(parsed.msg).toContain("Bearer [REDACTED]");
    expect(parsed.msg).toContain("postgresql://[REDACTED]@");
  });
});
