/**
 * Minimal structured (JSON-lines) logger.
 *
 * Privacy rules:
 *  - Customer data (name, phone, email, message) must never be logged. As a safety net,
 *    any context key that looks sensitive is replaced with "[REDACTED]".
 *  - Errors are serialised without their message when they come from Prisma, because Prisma
 *    validation messages can contain the submitted data.
 */

type Level = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY =
  /(phone|mobile|e-?mail|message|full_?name|customer_?name|password|pass|secret|token|authorization|api_?key|credential|cookie|database_?url|direct_?url|user_?agent|^ip$|raw_?ip)/i;

const MAX_LOG_STRING_LENGTH = 300;
const MAX_CAUSE_DEPTH = 3;

export function scrubSensitiveString(value: string): string {
  const scrubbed = value
    .replace(
      /(?:(postgres(?:ql)?|https?|smtps?):\/\/(?:[^/\s:@]+:[^/\s@]+@)?[^\s<>"']+|([^\s<>"']+@[^\s<>"']+))/gi,
      (match, scheme: string | undefined) => {
        if (scheme) {
          return match.replace(
            /((?:postgres(?:ql)?|https?|smtps?):\/\/)[^/\s:@]+:[^/\s@]+@/i,
            "$1[REDACTED]@",
          );
        }
        return "[email]";
      },
    )
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bre_[A-Za-z0-9_-]{6,}\b/g, "[REDACTED_KEY]")
    .replace(/\b(password|pass|secret|token|api_?key)\s*[:=]\s*\S+/gi, "$1=[REDACTED]");
  return scrubbed.length > MAX_LOG_STRING_LENGTH
    ? `${scrubbed.slice(0, MAX_LOG_STRING_LENGTH)}…`
    : scrubbed;
}

export type LogContext = Record<string, unknown>;

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(bindings: LogContext): Logger;
}

function minLevel(): number {
  const configured = (process.env.LOG_LEVEL ?? "info").toLowerCase() as Level;
  return LEVEL_ORDER[configured] ?? LEVEL_ORDER.info;
}

export function serializeError(
  error: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet(),
): LogContext {
  if (depth > MAX_CAUSE_DEPTH) return { name: "TruncatedCause" };

  if (error instanceof Error) {
    if (seen.has(error)) return { name: "CircularError" };
    seen.add(error);

    const withMeta = error as Error & { code?: unknown; cause?: unknown; errors?: unknown };
    const base: LogContext = { name: error.name };
    if (typeof withMeta.code === "string") base.code = withMeta.code;

    // Never log raw exception messages in production or for Prisma errors (they can echo input/secrets).
    if (process.env.NODE_ENV !== "production" && !error.name.startsWith("PrismaClient")) {
      base.detail = scrubSensitiveString(error.message);
      if (error.stack && depth === 0) {
        base.stack = scrubSensitiveString(error.stack.split("\n").slice(0, 6).join("\n"));
      }
    }

    if (withMeta.cause !== undefined) {
      base.cause = serializeError(withMeta.cause, depth + 1, seen);
    }
    if (Array.isArray(withMeta.errors) && withMeta.errors.length > 0) {
      base.errors = withMeta.errors
        .slice(0, 5)
        .map((inner) => serializeError(inner, depth + 1, seen));
    }
    return base;
  }
  return { name: "NonErrorThrown" };
}

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[TRUNCATED]";
  if (value instanceof Error) return serializeError(value);
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(inner, depth + 1);
    }
    return out;
  }
  if (typeof value === "string") return scrubSensitiveString(value);
  return value;
}

function write(level: Level, bindings: LogContext, message: string, context?: LogContext) {
  if (LEVEL_ORDER[level] < minLevel()) return;
  const entry = {
    time: new Date().toISOString(),
    level,
    msg: scrubSensitiveString(message),
    ...(redact({ ...bindings, ...context }) as LogContext),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function createLogger(bindings: LogContext): Logger {
  return {
    debug: (message, context) => write("debug", bindings, message, context),
    info: (message, context) => write("info", bindings, message, context),
    warn: (message, context) => write("warn", bindings, message, context),
    error: (message, context) => write("error", bindings, message, context),
    child: (extra) => createLogger({ ...bindings, ...extra }),
  };
}

export const logger: Logger = createLogger({ service: "salem-bouncers" });
