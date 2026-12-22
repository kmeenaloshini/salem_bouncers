import { z } from "zod";
import { configError } from "@/server/lib/errors";
import { logger } from "@/server/lib/logger";

/**
 * Server environment, validated once and cached.
 *
 * - Validation is LAZY (first call to getEnv()), so `next build` never needs production secrets.
 * - Invalid configuration raises an error whose details are logged but never sent to clients.
 *   Error text contains variable NAMES and fixed explanations only, never the values
 *   (see describeIssue below, which also strips values Zod would otherwise echo back).
 * - Nothing here assumes a hosting provider. Settings that depend on the host (client-IP header,
 *   number of trusted proxies) have no default in production and must be set explicitly.
 */

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(blankToUndefined, z.string().trim().optional());

const boolFlag = (fallback: boolean) =>
  z
    .preprocess(blankToUndefined, z.enum(["true", "false"]).default(fallback ? "true" : "false"))
    .transform((value) => value === "true");

const intInRange = (fallback: number, min: number, max: number) =>
  z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(min).max(max).default(fallback),
  );

const splitCommaList = (raw: string) =>
  raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ */
/* Client IP header allowlist                                           */
/* ------------------------------------------------------------------ */

/**
 * Headers the app is willing to read the visitor IP from. Only configure the one that YOUR
 * proxy / host sets and overwrites; a header a client can send freely is spoofable and would
 * let attackers dodge the IP rate limit. Anything outside this list is rejected at startup.
 */
export const SUPPORTED_CLIENT_IP_HEADERS = [
  "x-forwarded-for",
  "x-real-ip",
  "cf-connecting-ip",
  "true-client-ip",
  "fastly-client-ip",
  "fly-client-ip",
  "x-vercel-forwarded-for",
  "x-azure-clientip",
  "do-connecting-ip",
] as const;

const clientIpHeaderSchema = z.preprocess((value) => {
  const cleaned = blankToUndefined(value);
  return typeof cleaned === "string" ? cleaned.trim().toLowerCase() : cleaned;
}, z.enum(SUPPORTED_CLIENT_IP_HEADERS).optional());

/** Development-only conveniences. Production must set both values explicitly. */
const DEV_DEFAULT_CLIENT_IP_HEADER = "x-forwarded-for" as const;
const DEV_DEFAULT_TRUSTED_PROXY_HOPS = 1;

/* ------------------------------------------------------------------ */
/* PostgreSQL URLs                                                      */
/* ------------------------------------------------------------------ */

type UrlProblem = "malformed" | "not_postgres" | "no_host" | "placeholder";

const URL_PROBLEM_MESSAGES: Record<UrlProblem, string> = {
  malformed:
    "is not a valid URL (special characters in the user name or password must be percent-encoded)",
  not_postgres: "must start with postgresql:// or postgres://",
  no_host: "must include a database host",
  placeholder: "still contains the example USER:PASSWORD placeholder from .env.example",
};

function inspectPostgresUrl(value: string): { problem?: UrlProblem; url?: URL } {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // Never forward the parser's own message: it can echo the connection string.
    return { problem: "malformed" };
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") return { problem: "not_postgres" };
  // An empty host is legal only when a unix-socket host is given as ?host=/path
  if (!url.hostname && !url.searchParams.has("host")) return { problem: "no_host" };
  if (url.username === "USER" && url.password === "PASSWORD") return { problem: "placeholder" };
  return { url };
}

const stringWithRequiredError = (message: string) =>
  z.string({ error: (issue) => (issue.input === undefined ? message : undefined) });

/**
 * `direct: true` is for DIRECT_URL, which is used ONLY by the Prisma CLI (migrations) and must
 * therefore be a non-pooled connection. The application itself only ever uses DATABASE_URL.
 */
const postgresUrl = (options: { direct: boolean; required?: boolean }) =>
  (options.required ? stringWithRequiredError("is required") : z.string())
    .trim()
    .superRefine((value, ctx) => {
      const { problem, url } = inspectPostgresUrl(value);
      if (problem) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: URL_PROBLEM_MESSAGES[problem] });
        return;
      }
      if (options.direct && url?.searchParams.get("pgbouncer") === "true") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "must be a direct (non-pooled) connection: remove pgbouncer=true or use the provider's direct URL",
        });
      }
    });

/* ------------------------------------------------------------------ */
/* Origins, e-mail addresses, sender                                    */
/* ------------------------------------------------------------------ */

const originSchema = z
  .string()
  .superRefine((value, ctx) => {
    let origin: string | undefined;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:") origin = url.origin.toLowerCase();
    } catch {
      origin = undefined;
    }
    if (!origin || origin !== value.replace(/\/+$/, "").toLowerCase()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "must contain origins only, e.g. https://example.com (scheme and host, no path)",
      });
    }
  })
  .transform((value) => value.replace(/\/+$/, "").toLowerCase());

const originList = z.preprocess(
  blankToUndefined,
  z.string().transform(splitCommaList).pipe(z.array(originSchema).max(10)).optional(),
);

const emailList = z.preprocess(
  blankToUndefined,
  z
    .string()
    .transform(splitCommaList)
    .pipe(
      z
        .array(z.string().email("must contain valid email addresses separated by commas"))
        .min(1)
        .max(10),
    )
    .transform((list) => [...new Set(list.map((address) => address.toLowerCase()))])
    .optional(),
);

const SENDER_PATTERN = /^(?:([^<>\r\n]{1,100}?)\s*<([^<>\s]+)>|([^<>\s]+))$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

/** Accepts `Name <address@domain>` or a bare `address@domain`; rejects line breaks and junk. */
export function isValidSender(value: string): boolean {
  const trimmed = value.trim();
  if (CONTROL_CHARS.test(trimmed)) return false;
  const match = SENDER_PATTERN.exec(trimmed);
  if (!match) return false;
  const address = match[2] ?? match[3];
  return address.length <= 254 && z.string().email().safeParse(address).success;
}

const senderSchema = z.preprocess(
  blankToUndefined,
  z
    .string()
    .trim()
    .max(200, "is too long")
    .refine(isValidSender, 'must look like "Name <address@domain>" or "address@domain"')
    .optional(),
);

const SMTP_HOST_PATTERN =
  /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$/;
const RESEND_KEY_PATTERN = /^re_\S{8,}$/;
const HEADER_SAFE_SECRET = /^[A-Za-z0-9._~+/=-]+$/;

/** Ports where the secure flag has a well-known value. */
const IMPLICIT_TLS_PORT = 465;
const STARTTLS_PORTS = [25, 587, 2525];

const envSchema = z
  .object({
    /** Only used to detect production-specific rules; Next.js sets it itself. */
    NODE_ENV: z.preprocess(blankToUndefined, z.string().trim().optional()),

    /* ---- Database ------------------------------------------------- */
    // Runtime connection used by the application (may be a pooled/serverless URL).
    DATABASE_URL: postgresUrl({ direct: false, required: true }),
    // Used ONLY by the Prisma CLI for migrations; the running app never connects with it.
    // Optional here so a missing value can never take the site down at runtime. Keep it set
    // wherever you run `prisma migrate` (see prisma/schema.prisma `directUrl`).
    DIRECT_URL: z.preprocess(blankToUndefined, postgresUrl({ direct: true }).optional()),

    /* ---- Security ------------------------------------------------- */
    RATE_LIMIT_HASH_SECRET: stringWithRequiredError("is required").min(
      32,
      "must be at least 32 characters",
    ),
    AUTH_SECRET: z.preprocess(
      blankToUndefined,
      z.string().trim().min(32, "must be at least 32 characters").optional(),
    ),
    COOKIE_SECURE: z.preprocess(blankToUndefined, z.enum(["true", "false"]).optional()).transform(
      (value) => (value === undefined ? undefined : value === "true"),
    ),

    APP_BASE_URL: z.preprocess(blankToUndefined, originSchema.optional()),
    ALLOWED_ORIGINS: originList,

    // Host-dependent: no default in production. Allowlist only (see SUPPORTED_CLIENT_IP_HEADERS).
    CLIENT_IP_HEADER: clientIpHeaderSchema,
    // Number of YOUR proxies in front of the app. Host-dependent: required in production.
    TRUSTED_PROXY_HOPS: z.preprocess(
      blankToUndefined,
      z.coerce.number().int().min(1).max(5).optional(),
    ),

    RATE_LIMIT_IP_MAX: intInRange(5, 1, 1000),
    RATE_LIMIT_IP_WINDOW_SECONDS: intInRange(600, 10, 86_400),
    RATE_LIMIT_IP_DAILY_MAX: intInRange(20, 1, 10_000),
    RATE_LIMIT_PHONE_MAX: intInRange(3, 1, 1000),
    RATE_LIMIT_PHONE_WINDOW_SECONDS: intInRange(3600, 10, 86_400),

    /* ---- Business e-mail notification ------------------------------ */
    EMAIL_PROVIDER: z.preprocess(blankToUndefined, z.enum(["none", "resend", "smtp"]).default("none")),
    BUSINESS_NOTIFICATION_EMAILS: emailList,
    EMAIL_FROM: senderSchema,
    BUSINESS_NAME: z.preprocess(blankToUndefined, z.string().trim().max(80).default("Salem Bouncers")),
    RESEND_API_KEY: optionalString,
    SMTP_HOST: optionalString,
    SMTP_PORT: intInRange(587, 1, 65_535),
    SMTP_SECURE: boolFlag(false),
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,

    EMAIL_SEND_INLINE: boolFlag(true),
    EMAIL_INLINE_WAIT_MS: intInRange(4000, 0, 20_000),
    // Max 15 s: the retry endpoint stops starting new sends after 45 s and has a 60 s limit
    // (see notification.service.ts and the dispatch route), so one last send must fit in 15 s.
    EMAIL_SEND_TIMEOUT_MS: intInRange(10_000, 1000, 15_000),
    EMAIL_MAX_ATTEMPTS: intInRange(8, 1, 50),
    EMAIL_RETRY_BASE_SECONDS: intInRange(60, 5, 3600),
    EMAIL_RETRY_MAX_SECONDS: intInRange(21_600, 60, 172_800),
    EMAIL_LOCK_SECONDS: intInRange(300, 30, 3600),
    EMAIL_DISPATCH_BATCH_SIZE: intInRange(10, 1, 100),

    /* ---- Retry worker ---------------------------------------------- */
    // Protects GET/POST /api/internal/notifications/dispatch, the only built-in retry mechanism.
    CRON_SECRET: z.preprocess(
      blankToUndefined,
      z
        .string()
        .min(32, "must be at least 32 characters")
        .max(256, "must be at most 256 characters")
        .regex(HEADER_SAFE_SECRET, "may only contain letters, digits and . _ ~ + / = -")
        .optional(),
    ),
  })
  .superRefine((env, ctx) => {
    const fail = (name: keyof typeof env, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [name], message });
    const isProduction = env.NODE_ENV === "production";
    const providerEnabled = env.EMAIL_PROVIDER !== "none";

    /* ---- Host-dependent proxy settings: explicit in production ------ */
    if (isProduction && !env.CLIENT_IP_HEADER) {
      fail(
        "CLIENT_IP_HEADER",
        `must be set explicitly in production to the header your host sets (one of: ${SUPPORTED_CLIENT_IP_HEADERS.join(", ")})`,
      );
    }
    if (isProduction && env.TRUSTED_PROXY_HOPS === undefined) {
      fail(
        "TRUSTED_PROXY_HOPS",
        "must be set explicitly in production to the number of your proxies in front of the app (1-5)",
      );
    }
    if (isProduction && (!env.ALLOWED_ORIGINS || env.ALLOWED_ORIGINS.length === 0)) {
      fail(
        "ALLOWED_ORIGINS",
        "must be set explicitly in production to a comma-separated list of allowed origins (e.g. https://example.com)",
      );
    }

    /* ---- Secrets must be independent ------------------------------- */
    if (env.CRON_SECRET && env.CRON_SECRET === env.RATE_LIMIT_HASH_SECRET) {
      fail("CRON_SECRET", "must differ from RATE_LIMIT_HASH_SECRET");
    }
    if (env.AUTH_SECRET && env.AUTH_SECRET === env.RATE_LIMIT_HASH_SECRET) {
      fail("AUTH_SECRET", "must differ from RATE_LIMIT_HASH_SECRET");
    }
    if (env.AUTH_SECRET && env.CRON_SECRET && env.AUTH_SECRET === env.CRON_SECRET) {
      fail("AUTH_SECRET", "must differ from CRON_SECRET");
    }

    /* ---- Rate limits ------------------------------------------------ */
    if (env.RATE_LIMIT_IP_DAILY_MAX < env.RATE_LIMIT_IP_MAX) {
      fail("RATE_LIMIT_IP_DAILY_MAX", "must not be lower than RATE_LIMIT_IP_MAX");
    }

    /* ---- E-mail: generic requirements ------------------------------ */
    if (providerEnabled) {
      if (!env.EMAIL_FROM) fail("EMAIL_FROM", "is required when EMAIL_PROVIDER is not none");
      if (!env.BUSINESS_NOTIFICATION_EMAILS?.length) {
        fail("BUSINESS_NOTIFICATION_EMAILS", "is required when EMAIL_PROVIDER is not none");
      }
      // Failed notifications are only retried by the dispatch endpoint, so a configured
      // provider without it would leave failures PENDING/FAILED forever without any signal.
      if (!env.CRON_SECRET) {
        fail(
          "CRON_SECRET",
          "is required when EMAIL_PROVIDER is not none: it protects the retry endpoint /api/internal/notifications/dispatch, which a scheduler must call to retry failed notifications",
        );
      }
    }

    /* ---- E-mail: provider-specific requirements -------------------- */
    if (env.EMAIL_PROVIDER === "resend") {
      if (!env.RESEND_API_KEY) {
        fail("RESEND_API_KEY", "is required when EMAIL_PROVIDER is resend");
      } else if (!RESEND_KEY_PATTERN.test(env.RESEND_API_KEY)) {
        fail("RESEND_API_KEY", 'does not look like a Resend API key (expected "re_..." without spaces)');
      }
    }

    if (env.EMAIL_PROVIDER === "smtp") {
      if (!env.SMTP_HOST) {
        fail("SMTP_HOST", "is required when EMAIL_PROVIDER is smtp");
      } else if (!SMTP_HOST_PATTERN.test(env.SMTP_HOST)) {
        fail("SMTP_HOST", "must be a bare host name (no scheme, port, path or spaces)");
      }

      if (env.SMTP_PORT === IMPLICIT_TLS_PORT && !env.SMTP_SECURE) {
        fail("SMTP_SECURE", "must be true when SMTP_PORT is 465 (implicit TLS)");
      }
      if (env.SMTP_SECURE && STARTTLS_PORTS.includes(env.SMTP_PORT)) {
        fail("SMTP_SECURE", "must be false for STARTTLS ports (25, 587, 2525); use true only with port 465");
      }
      if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
        fail("SMTP_USER", "SMTP_USER and SMTP_PASSWORD must be set together");
      }
    }

    /* ---- E-mail: timing compatibility ------------------------------ */
    // The lease must outlive a send (plus database round-trips), otherwise another worker could
    // re-claim a notification that is still being sent and deliver a duplicate.
    if (env.EMAIL_LOCK_SECONDS * 1000 < env.EMAIL_SEND_TIMEOUT_MS * 2) {
      fail(
        "EMAIL_LOCK_SECONDS",
        "must be at least twice EMAIL_SEND_TIMEOUT_MS (converted to seconds) so a send cannot outlive its lease",
      );
    }
    if (env.EMAIL_RETRY_BASE_SECONDS > env.EMAIL_RETRY_MAX_SECONDS) {
      fail("EMAIL_RETRY_BASE_SECONDS", "must not exceed EMAIL_RETRY_MAX_SECONDS");
    }
  })
  .transform((env) => ({
    ...env,
    // Non-production convenience only (local requests carry no proxy headers). In production
    // the rules above guarantee both values were set explicitly.
    CLIENT_IP_HEADER: env.CLIENT_IP_HEADER ?? DEV_DEFAULT_CLIENT_IP_HEADER,
    TRUSTED_PROXY_HOPS: env.TRUSTED_PROXY_HOPS ?? DEV_DEFAULT_TRUSTED_PROXY_HOPS,
  }));

export type Env = z.infer<typeof envSchema>;

/* ------------------------------------------------------------------ */
/* Error reporting (never includes values)                              */
/* ------------------------------------------------------------------ */

/**
 * Zod's default text for some issue kinds echoes the rejected value ("received 'xyz'").
 * Those are rewritten here, so a mistyped secret can never end up in a log line.
 */
function describeIssue(issue: z.ZodError["issues"][number]): string {
  const name = issue.path.map(String).join(".") || "env";
  switch (issue.code) {
    case "invalid_value":
      return `${name}: must be one of ${issue.values.map(String).join(", ")}`;
    case "invalid_union":
    case "invalid_key":
    case "invalid_element":
    case "not_multiple_of":
    case "unrecognized_keys":
      return `${name}: has an unsupported value (value not shown)`;
    default:
      return `${name}: ${issue.message}`;
  }
}

/** Human-readable warnings for configurations that are valid but probably unintended. */
export function collectEnvWarnings(env: Env): string[] {
  const warnings: string[] = [];
  const isProduction = env.NODE_ENV === "production";

  if (isProduction && env.EMAIL_PROVIDER === "none") {
    warnings.push(
      "EMAIL_PROVIDER is none in production: enquiries are saved but no business notification is sent and every notification stays PENDING.",
    );
  }
  if (env.EMAIL_PROVIDER !== "none" && !env.EMAIL_SEND_INLINE) {
    warnings.push(
      "EMAIL_SEND_INLINE is false: notifications are delivered only when the retry job runs, so alerts are delayed by the scheduler interval.",
    );
  }
  if (env.EMAIL_INLINE_WAIT_MS > env.EMAIL_SEND_TIMEOUT_MS) {
    warnings.push("EMAIL_INLINE_WAIT_MS is larger than EMAIL_SEND_TIMEOUT_MS; the extra wait has no effect.");
  }
  if (isProduction && env.EMAIL_PROVIDER === "smtp" && !env.SMTP_USER) {
    warnings.push("SMTP is configured without authentication (SMTP_USER/SMTP_PASSWORD not set).");
  }
  if (isProduction && env.ALLOWED_ORIGINS?.some((origin) => origin.startsWith("http://"))) {
    warnings.push("ALLOWED_ORIGINS contains a plain http:// origin in production.");
  }
  if (isProduction && env.EMAIL_PROVIDER !== "none" && !env.APP_BASE_URL && !env.ALLOWED_ORIGINS?.length) {
    warnings.push(
      "APP_BASE_URL is not set: customer booking acknowledgement emails will use a relative tracking link.",
    );
  }
  if (!env.AUTH_SECRET) {
    warnings.push("AUTH_SECRET is not set: admin authentication and session verification are disabled.");
  }
  if (isProduction && env.COOKIE_SECURE === false) {
    warnings.push("COOKIE_SECURE is false in production: admin session cookies will not require HTTPS.");
  }
  return warnings;
}

/** Pure parsing (used by tests). Throws an AppError whose internal details name the bad variables. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw configError(result.error.issues.map(describeIssue));
  }
  return result.data;
}

let cached: Env | undefined;

/** Validates on first use only (never at import/build time), then caches. */
export function getEnv(): Env {
  if (!cached) {
    const parsed = parseEnv(process.env);
    const warnings = collectEnvWarnings(parsed);
    if (warnings.length > 0) {
      logger.warn("environment configuration warnings", { warnings });
    }
    cached = parsed;
  }
  return cached;
}

/** For tests only. */
export function resetEnvCache(): void {
  cached = undefined;
}