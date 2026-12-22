import { afterEach, describe, expect, it } from "vitest";
import { parseEnv, resetEnvCache } from "@/server/config/env";
import { getClientIp } from "@/server/lib/client-ip";
import { jsonFailure, readJsonBody, toAppError } from "@/server/lib/http";
import { AppError, rateLimited } from "@/server/lib/errors";
import { assertAllowedOrigin, readIdempotencyKey } from "@/server/lib/request-guards";

const post = (body: string, headers: Record<string, string> = { "content-type": "application/json" }) =>
  new Request("http://localhost/api", { method: "POST", headers, body });

describe("readJsonBody", () => {
  it("parses valid JSON", async () => {
    expect(await readJsonBody(post('{"a":1}'), 1024)).toEqual({ a: 1 });
  });

  it("rejects wrong content type with 415", async () => {
    await expect(readJsonBody(post("{}", { "content-type": "text/plain" }), 1024)).rejects.toMatchObject({
      status: 415,
    });
  });

  it("rejects malformed JSON with 400", async () => {
    await expect(readJsonBody(post("{oops"), 1024)).rejects.toMatchObject({ status: 400 });
  });

  it("rejects oversized bodies with 413", async () => {
    await expect(readJsonBody(post(JSON.stringify({ a: "x".repeat(2000) })), 1024)).rejects.toMatchObject({
      status: 413,
    });
  });
});

describe("readIdempotencyKey", () => {
  it("requires and validates the header", () => {
    expect(() => readIdempotencyKey(new Headers())).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => readIdempotencyKey(new Headers({ "idempotency-key": "short" }))).toThrowError(
      expect.objectContaining({ code: "IDEMPOTENCY_KEY_INVALID" }),
    );
    expect(readIdempotencyKey(new Headers({ "idempotency-key": "8f14e45f-ceea-467f-a8f7-123456789abc" }))).toBe(
      "8f14e45f-ceea-467f-a8f7-123456789abc",
    );
  });
});

describe("error mapping", () => {
  it("never leaks unknown error details", async () => {
    const appError = toAppError(new Error("password=hunter2 connection refused"));
    expect(appError.status).toBe(500);
    const body = await jsonFailure(appError, "req-1").json();
    expect(JSON.stringify(body)).not.toContain("hunter2");
  });

  it("maps database connectivity errors to 503", () => {
    const initErr = Object.assign(new Error("db"), { name: "PrismaClientInitializationError" });
    expect(toAppError(initErr).status).toBe(503);

    const rawShutdownErr = Object.assign(new Error("raw query failed"), {
      name: "PrismaClientKnownRequestError",
      code: "P2010",
      meta: { code: "57P01" },
    });
    expect(toAppError(rawShutdownErr).status).toBe(503);

    const wrapped = new Error("outer", { cause: initErr });
    expect(toAppError(wrapped).status).toBe(503);

    const rawSyntaxErr = Object.assign(new Error("bad sql"), {
      name: "PrismaClientKnownRequestError",
      code: "P2010",
      meta: { code: "42601" },
    });
    expect(toAppError(rawSyntaxErr).status).toBe(500);

    const unknownWithoutCause = Object.assign(new Error("unknown prisma"), {
      name: "PrismaClientUnknownRequestError",
    });
    expect(toAppError(unknownWithoutCause).status).toBe(500);

    const unknownConnRefused = Object.assign(
      new Error("unknown prisma", { cause: Object.assign(new Error("connect"), { code: "ECONNREFUSED" }) }),
      { name: "PrismaClientUnknownRequestError" },
    );
    expect(toAppError(unknownConnRefused).status).toBe(503);

    const uniqueViolation = Object.assign(new Error("dup"), {
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    });
    expect(toAppError(uniqueViolation).status).toBe(500);

    const nonPrismaConnErr = Object.assign(new Error("smtp refused"), { code: "ECONNREFUSED" });
    expect(toAppError(nonPrismaConnErr).status).toBe(500);
  });

  it("adds Retry-After for rate limits", () => {
    const response = jsonFailure(rateLimited(42), "req-2");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(toAppError(new AppError("FORBIDDEN", 403, "no")).status).toBe(403);
  });
});

describe("assertAllowedOrigin", () => {
  const originalAllowed = process.env.ALLOWED_ORIGINS;

  afterEach(() => {
    process.env.ALLOWED_ORIGINS = originalAllowed;
    resetEnvCache();
  });

  it("validates Origin headers using URL parsing", () => {
    process.env.ALLOWED_ORIGINS = "https://salembouncers.example";
    resetEnvCache();

    expect(() => assertAllowedOrigin(new Headers())).not.toThrow();
    expect(() =>
      assertAllowedOrigin(new Headers({ origin: "https://salembouncers.example" })),
    ).not.toThrow();
    expect(() =>
      assertAllowedOrigin(new Headers({ origin: "https://salembouncers.example:443" })),
    ).not.toThrow();

    for (const bad of ["", "null", "https://evil.example", "https://salembouncers.example/path", "javascript:alert(1)"]) {
      expect(() => assertAllowedOrigin(new Headers({ origin: bad }))).toThrowError(
        expect.objectContaining({ status: 403 }),
      );
    }
  });

  it("enforces ALLOWED_ORIGINS and missing Origin rules in production while preserving Bearer server calls and dev mode", () => {
    const envMutable = process.env as Record<string, string | undefined>;
    const originalNodeEnv = envMutable.NODE_ENV;
    const originalClientIpHeader = envMutable.CLIENT_IP_HEADER;
    const originalProxyHops = envMutable.TRUSTED_PROXY_HOPS;
    const originalDb = envMutable.DATABASE_URL;
    const originalHashSecret = envMutable.RATE_LIMIT_HASH_SECRET;

    try {
      const prodBase = {
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/salem",
        RATE_LIMIT_HASH_SECRET: "a".repeat(32),
        CLIENT_IP_HEADER: "x-forwarded-for",
        TRUSTED_PROXY_HOPS: "1",
      };

      expect(() => parseEnv(prodBase)).toThrow();
      expect(() => parseEnv({ ...prodBase, ALLOWED_ORIGINS: "" })).toThrow();
      expect(() => parseEnv({ ...prodBase, ALLOWED_ORIGINS: "https://salembouncers.example/path" })).toThrow();
      expect(() =>
        parseEnv({ ...prodBase, ALLOWED_ORIGINS: "https://salembouncers.example" }),
      ).not.toThrow();

      envMutable.NODE_ENV = "production";
      envMutable.DATABASE_URL = prodBase.DATABASE_URL;
      envMutable.RATE_LIMIT_HASH_SECRET = prodBase.RATE_LIMIT_HASH_SECRET;
      envMutable.CLIENT_IP_HEADER = prodBase.CLIENT_IP_HEADER;
      envMutable.TRUSTED_PROXY_HOPS = prodBase.TRUSTED_PROXY_HOPS;
      envMutable.ALLOWED_ORIGINS = "https://salembouncers.example";
      resetEnvCache();

      // 1. Missing Origin, no Authorization in production -> 403
      expect(() => assertAllowedOrigin(new Headers())).toThrowError(
        expect.objectContaining({ status: 403 }),
      );

      // 2. Missing Origin, arbitrary Bearer token, no Cookie in production -> 403
      expect(() =>
        assertAllowedOrigin(new Headers({ authorization: "Bearer arbitrary-token" })),
      ).toThrowError(expect.objectContaining({ status: 403 }));

      // 3. Missing Origin, arbitrary Bearer token with Cookie in production -> 403
      expect(() =>
        assertAllowedOrigin(
          new Headers({
            authorization: "Bearer arbitrary-token",
            cookie: "sb_admin_session=tok",
          }),
        ),
      ).toThrowError(expect.objectContaining({ status: 403 }));

      // 4. Valid configured Origin in production -> accepted
      expect(() =>
        assertAllowedOrigin(new Headers({ origin: "https://salembouncers.example" })),
      ).not.toThrow();

      // 5. Untrusted Origin in production -> 403
      expect(() =>
        assertAllowedOrigin(new Headers({ origin: "https://evil.example" })),
      ).toThrowError(expect.objectContaining({ status: 403 }));

      // 6. Development behavior remains compatible when Origin or ALLOWED_ORIGINS is omitted
      envMutable.NODE_ENV = "development";
      delete envMutable.ALLOWED_ORIGINS;
      resetEnvCache();
      expect(() =>
        assertAllowedOrigin(new Headers({ cookie: "sb_admin_session=tok" })),
      ).not.toThrow();
    } finally {
      envMutable.NODE_ENV = originalNodeEnv;
      envMutable.CLIENT_IP_HEADER = originalClientIpHeader;
      envMutable.TRUSTED_PROXY_HOPS = originalProxyHops;
      envMutable.DATABASE_URL = originalDb;
      envMutable.RATE_LIMIT_HASH_SECRET = originalHashSecret;
      resetEnvCache();
    }
  });
});

const xff = (value: string) => new Headers({ "x-forwarded-for": value });
const XFF = "x-forwarded-for";

describe("getClientIp – x-forwarded-for chain", () => {
  it("one trusted proxy: uses the last entry", () => {
    expect(getClientIp(xff("203.0.113.9"), XFF, 1)).toBe("203.0.113.9");
    expect(getClientIp(xff("198.51.100.7, 203.0.113.9"), XFF, 1)).toBe("203.0.113.9");
  });

  it("multiple trusted proxies: counts from the right", () => {
    const headers = xff("198.51.100.7, 203.0.113.9, 10.0.0.1, 10.0.0.2");
    expect(getClientIp(headers, XFF, 2)).toBe("10.0.0.1");
    expect(getClientIp(headers, XFF, 3)).toBe("203.0.113.9");
    expect(getClientIp(headers, XFF, 4)).toBe("198.51.100.7");
  });

  it("never trusts spoofed left-most entries", () => {
    const headers = xff("1.1.1.1, 2.2.2.2, 203.0.113.9");
    expect(getClientIp(headers, XFF, 1)).toBe("203.0.113.9");
    expect(getClientIp(headers, XFF, 1)).not.toBe("1.1.1.1");
  });

  it("returns null when the chain is shorter than the trusted hop count", () => {
    expect(getClientIp(xff("203.0.113.9"), XFF, 2)).toBeNull();
  });

  it("returns null when the selected entry is empty or invalid", () => {
    expect(getClientIp(xff("203.0.113.9, "), XFF, 1)).toBeNull();
    expect(getClientIp(xff("203.0.113.9,,10.0.0.1"), XFF, 2)).toBeNull();
    expect(getClientIp(xff("not-an-ip"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("999.1.1.1"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("example.com"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("   "), XFF, 1)).toBeNull();
  });

  it("an invalid entry that is NOT selected does not matter", () => {
    expect(getClientIp(xff("garbage, 203.0.113.9"), XFF, 1)).toBe("203.0.113.9");
  });

  it("returns null when the header is missing", () => {
    expect(getClientIp(new Headers(), XFF, 1)).toBeNull();
  });

  it("is case-insensitive about the configured header name", () => {
    expect(getClientIp(xff("203.0.113.9"), "X-Forwarded-For", 1)).toBe("203.0.113.9");
  });

  it("merges repeated header lines into one chain", () => {
    const headers = new Headers();
    headers.append(XFF, "6.6.6.6");
    headers.append(XFF, "203.0.113.9");
    expect(getClientIp(headers, XFF, 1)).toBe("203.0.113.9");
  });
});

describe("getClientIp – address formats", () => {
  it("IPv4 with port", () => {
    expect(getClientIp(xff("203.0.113.9:5555"), XFF, 1)).toBe("203.0.113.9");
    expect(getClientIp(xff("203.0.113.9:0"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("203.0.113.9:70000"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("203.0.113.9:"), XFF, 1)).toBeNull();
  });

  it("bracketed IPv6 with port", () => {
    expect(getClientIp(xff("[2001:db8::1]:443"), XFF, 1)).toBe("2001:db8::1");
    expect(getClientIp(xff("[2001:db8::1]"), XFF, 1)).toBe("2001:db8::1");
    expect(getClientIp(xff("[2001:db8::1]:99999"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("[2001:db8::1"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("[1.2.3.4]:80"), XFF, 1)).toBeNull();
  });

  it("bare IPv6", () => {
    expect(getClientIp(xff("2001:db8::1"), XFF, 1)).toBe("2001:db8::1");
    expect(getClientIp(xff("::1"), XFF, 1)).toBe("::1");
  });

  it("normalises equivalent IPv6 spellings to one value", () => {
    const expected = "2001:db8::1";
    expect(getClientIp(xff("2001:DB8:0:0:0:0:0:1"), XFF, 1)).toBe(expected);
    expect(getClientIp(xff("[2001:0db8::0001]:8080"), XFF, 1)).toBe(expected);
  });

  it("converts IPv4-mapped IPv6 to IPv4", () => {
    expect(getClientIp(xff("::ffff:203.0.113.9"), XFF, 1)).toBe("203.0.113.9");
  });

  it("rejects IPv6 zone identifiers and leading-zero IPv4 octets", () => {
    expect(getClientIp(xff("fe80::1%eth0"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("[fe80::1%25eth0]:80"), XFF, 1)).toBeNull();
    expect(getClientIp(xff("010.0.0.1"), XFF, 1)).toBeNull();
  });

  it("rejects absurdly long header values", () => {
    expect(getClientIp(xff(`${"1.1.1.1, ".repeat(400)}203.0.113.9`), XFF, 1)).toBeNull();
  });
});

describe("getClientIp – single-value headers", () => {
  const single = (name: string, value: string) => new Headers({ [name]: value });

  it("accepts exactly one valid address", () => {
    expect(getClientIp(single("cf-connecting-ip", "203.0.113.9"), "cf-connecting-ip", 1)).toBe("203.0.113.9");
    expect(getClientIp(single("x-real-ip", "[2001:db8::1]:443"), "x-real-ip", 1)).toBe("2001:db8::1");
  });

  it("ignores trustedHops (no chain selection)", () => {
    const headers = single("x-real-ip", "203.0.113.9");
    expect(getClientIp(headers, "x-real-ip", 1)).toBe("203.0.113.9");
    expect(getClientIp(headers, "x-real-ip", 3)).toBe("203.0.113.9");
  });

  it("rejects values containing multiple IPs", () => {
    expect(getClientIp(single("x-real-ip", "203.0.113.9, 10.0.0.1"), "x-real-ip", 1)).toBeNull();
    expect(getClientIp(single("x-real-ip", "203.0.113.9,10.0.0.1"), "x-real-ip", 1)).toBeNull();
    expect(getClientIp(single("x-real-ip", "203.0.113.9 10.0.0.1"), "x-real-ip", 1)).toBeNull();
  });

  it("rejects repeated header lines (they merge into a comma-separated value)", () => {
    const headers = new Headers();
    headers.append("cf-connecting-ip", "6.6.6.6");
    headers.append("cf-connecting-ip", "203.0.113.9");
    expect(getClientIp(headers, "cf-connecting-ip", 1)).toBeNull();
  });

  it("rejects malformed or missing values", () => {
    expect(getClientIp(single("x-real-ip", "not-an-ip"), "x-real-ip", 1)).toBeNull();
    expect(getClientIp(single("x-real-ip", "999.1.1.1"), "x-real-ip", 1)).toBeNull();
    expect(getClientIp(single("x-real-ip", " "), "x-real-ip", 1)).toBeNull();
    expect(getClientIp(new Headers(), "x-real-ip", 1)).toBeNull();
  });

  it("does not read x-forwarded-for when another header is configured", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.9" });
    expect(getClientIp(headers, "x-real-ip", 1)).toBeNull();
  });
});

describe("getClientIp – invalid configuration", () => {
  const headers = xff("203.0.113.9");

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60])(
    "throws for trustedHops = %s instead of defaulting to 1",
    (hops) => {
      expect(() => getClientIp(headers, XFF, hops)).toThrow(RangeError);
    },
  );

  it("validates trustedHops even for single-value headers", () => {
    expect(() => getClientIp(new Headers({ "x-real-ip": "203.0.113.9" }), "x-real-ip", 0)).toThrow(RangeError);
  });

  it("throws for an invalid header name", () => {
    expect(() => getClientIp(headers, "", 1)).toThrow(RangeError);
    expect(() => getClientIp(headers, "x forwarded for", 1)).toThrow(RangeError);
  });
});
