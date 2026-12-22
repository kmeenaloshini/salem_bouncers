const DISPOSABLE_TEST_DB_NAME = /(?:^|[_-])test(?:[_-]|$)/i;
const FORBIDDEN_DB_NAME = /(?:^|[_-])(prod|production|staging|live)(?:[_-]|$)/i;
const DEFAULT_ALLOWED_TEST_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function isExplicitIntegrationRun(): boolean {
  if (process.env.npm_lifecycle_event === "test:integration") return true;
  return process.argv.some((arg) => /(?:^|[\\/])tests[\\/]integration(?:[\\/]|$)/i.test(arg));
}

function getAllowedTestHosts(): Set<string> {
  const allowed = new Set(DEFAULT_ALLOWED_TEST_HOSTS);
  const extra = process.env.TEST_DATABASE_ALLOWED_HOSTS;
  if (extra) {
    for (const entry of extra.split(",")) {
      const normalized = entry.trim().toLowerCase().replace(/^\[|\]$/g, "");
      if (normalized) allowed.add(normalized);
    }
  }
  return allowed;
}

/**
 * Validates that a database URL is PostgreSQL, targets an approved local/allowlisted host,
 * and uses an explicitly named disposable test database (rejecting production-like names
 * such as `salem_bouncers` without a test suffix).
 */
export function assertSafeTestDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || !rawUrl.trim()) {
    throw new Error("TEST_DATABASE_URL is required for integration tests");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("TEST_DATABASE_URL must be a valid PostgreSQL URL");
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("TEST_DATABASE_URL must use the postgresql:// or postgres:// protocol");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const allowedHosts = getAllowedTestHosts();
  if (!host || !allowedHosts.has(host)) {
    throw new Error(
      `Refusing to run integration tests against non-local host "${host || "(empty)"}" (allowed: ${[...allowedHosts].join(", ")}; set TEST_DATABASE_ALLOWED_HOSTS to allow remote test hosts)`,
    );
  }

  const dbName = parsed.pathname.replace(/^\/+/, "");
  if (!dbName) {
    throw new Error("TEST_DATABASE_URL must include a database name");
  }

  if (FORBIDDEN_DB_NAME.test(dbName) || !DISPOSABLE_TEST_DB_NAME.test(dbName)) {
    throw new Error(
      `Refusing to run integration tests against non-test database "${dbName}" (must include a test marker such as *_test)`,
    );
  }

  return rawUrl;
}

// Integration runs with TEST_DATABASE_URL must never touch the regular dev/prod DATABASE_URL.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL);
} else {
  // Safe defaults so unit tests never touch a real database or mail provider.
  process.env.DATABASE_URL ??= "postgresql://user:pass@localhost:5432/salem_bouncers_test";
}
process.env.RATE_LIMIT_HASH_SECRET ??= "test-hash-secret-test-hash-secret-0123456789";
process.env.EMAIL_PROVIDER = "none";
process.env.LOG_LEVEL = "error";
