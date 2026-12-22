import { describe, expect, it } from "vitest";
import { computeRetryDelaySeconds, sanitizeErrorForStorage } from "@/server/notifications/retry-policy";
import { parseEnv } from "@/server/config/env";

describe("retry policy", () => {
  it("backs off exponentially and respects the cap", () => {
    const noJitter = () => 0;
    expect(computeRetryDelaySeconds(1, 60, 21600, noJitter)).toBe(60);
    expect(computeRetryDelaySeconds(2, 60, 21600, noJitter)).toBe(120);
    expect(computeRetryDelaySeconds(3, 60, 21600, noJitter)).toBe(240);
    expect(computeRetryDelaySeconds(20, 60, 21600, () => 1)).toBe(21600);
  });

  it("masks e-mail addresses before storing provider errors", () => {
    expect(sanitizeErrorForStorage("rejected customer@example.com now")).toBe("rejected [email] now");
  });
});

describe("parseEnv", () => {
  const base = {
    DATABASE_URL: "postgresql://u:p@localhost:5432/db",
    RATE_LIMIT_HASH_SECRET: "x".repeat(32),
  };

  it("applies defaults", () => {
    const env = parseEnv(base);
    expect(env.EMAIL_PROVIDER).toBe("none");
    expect(env.RATE_LIMIT_IP_MAX).toBe(5);
    expect(env.EMAIL_SEND_INLINE).toBe(true);
  });

  it("treats blank values as unset", () => {
    expect(parseEnv({ ...base, EMAIL_PROVIDER: "", CRON_SECRET: "" }).EMAIL_PROVIDER).toBe("none");
  });

  it("requires provider settings when a provider is selected", () => {
    expect(() => parseEnv({ ...base, EMAIL_PROVIDER: "resend" })).toThrow();
    const env = parseEnv({
      ...base,
      EMAIL_PROVIDER: "resend",
      RESEND_API_KEY: "re_exampleKey123456",
      EMAIL_FROM: "Salem Bouncers <enquiries@example.com>",
      BUSINESS_NOTIFICATION_EMAILS: "a@example.com, b@example.com",
      CRON_SECRET: "c".repeat(16) + "d".repeat(16),
    });
    expect(env.BUSINESS_NOTIFICATION_EMAILS).toEqual(["a@example.com", "b@example.com"]);
  });

  it("rejects weak secrets", () => {
    expect(() => parseEnv({ ...base, RATE_LIMIT_HASH_SECRET: "short" })).toThrow();
  });
});