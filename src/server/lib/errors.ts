/**
 * Application errors. Every error that can reach an HTTP response is an AppError whose
 * `message` is SAFE to show to a customer. Internal details go in `internalDetails`/`cause`
 * and are only ever logged, never returned.
 */

export type ErrorCode =
  | "BAD_REQUEST"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "INVALID_JSON"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "IDEMPOTENCY_KEY_INVALID"
  | "IDEMPOTENCY_CONFLICT"
  | "RATE_LIMITED"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "NOT_CONFIGURED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export interface AppErrorOptions {
  fieldErrors?: Record<string, string>;
  retryAfterSeconds?: number;
  headers?: Record<string, string>;
  internalDetails?: string[];
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;
  readonly retryAfterSeconds?: number;
  readonly headers?: Record<string, string>;
  readonly internalDetails?: string[];

  constructor(code: ErrorCode, status: number, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.fieldErrors = options.fieldErrors;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.headers = options.headers;
    this.internalDetails = options.internalDetails;
  }
}

export const validationError = (fieldErrors: Record<string, string>) =>
  new AppError("VALIDATION_ERROR", 422, "Please correct the highlighted fields and try again.", {
    fieldErrors,
  });

export const invalidJson = () =>
  new AppError("INVALID_JSON", 400, "The request body must be valid JSON.");

export const unsupportedMediaType = () =>
  new AppError("UNSUPPORTED_MEDIA_TYPE", 415, "Content-Type must be application/json.");

export const badRequest = (message: string, fieldErrors?: Record<string, string>) =>
  new AppError("BAD_REQUEST", 400, message, fieldErrors ? { fieldErrors } : {});

export const conflict = (message: string) =>
  new AppError("CONFLICT", 409, message);

export const payloadTooLarge = () =>
  new AppError("PAYLOAD_TOO_LARGE", 413, "The request is too large.");

export const idempotencyKeyRequired = () =>
  new AppError("IDEMPOTENCY_KEY_REQUIRED", 400, "An Idempotency-Key header is required.");

export const idempotencyKeyInvalid = () =>
  new AppError(
    "IDEMPOTENCY_KEY_INVALID",
    400,
    "The Idempotency-Key header must be 16–64 characters (letters, numbers, - or _).",
  );

export const idempotencyConflict = () =>
  new AppError(
    "IDEMPOTENCY_CONFLICT",
    409,
    "This submission key was already used with different details. Please reload the page and try again.",
  );

export const rateLimited = (retryAfterSeconds: number) =>
  new AppError(
    "RATE_LIMITED",
    429,
    "Too many requests. Please wait a little while and try again.",
    { retryAfterSeconds },
  );

export const forbidden = (message = "This request is not allowed.") =>
  new AppError("FORBIDDEN", 403, message);

export const unauthorized = (message = "Authentication required.") =>
  new AppError("UNAUTHORIZED", 401, message, {
    headers: { "WWW-Authenticate": "Bearer" },
  });

export const notFound = (message = "The requested resource was not found.") =>
  new AppError("NOT_FOUND", 404, message);

export const notConfigured = (internalDetail: string) =>
  new AppError("NOT_CONFIGURED", 503, "This service is not configured.", {
    internalDetails: [internalDetail],
  });

export const serviceUnavailable = (cause?: unknown) =>
  new AppError(
    "SERVICE_UNAVAILABLE",
    503,
    "The service is temporarily unavailable. Please try again in a few minutes.",
    { cause, retryAfterSeconds: 30 },
  );

export const internalError = (cause?: unknown) =>
  new AppError("INTERNAL_ERROR", 500, "Something went wrong on our side. Please try again.", {
    cause,
  });

/** Raised when environment variables are missing or invalid. Details are logged, never returned. */
export const configError = (issues: string[]) =>
  new AppError("INTERNAL_ERROR", 500, "Something went wrong on our side. Please try again.", {
    internalDetails: issues,
  });