import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { ApiFailure, ApiSuccess } from "@/types/enquiry-api";
import {
  AppError,
  internalError,
  invalidJson,
  payloadTooLarge,
  serviceUnavailable,
  unsupportedMediaType,
} from "@/server/lib/errors";
import { logger, serializeError, type Logger } from "@/server/lib/logger";

export interface ApiContext {
  requestId: string;
  log: Logger;
}

export type ApiHandler = (request: NextRequest, ctx: ApiContext) => Promise<NextResponse>;

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

export function resolveRequestId(headers: Headers): string {
  const incoming = headers.get("x-request-id");
  return incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
}

function baseHeaders(requestId: string): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Request-Id": requestId,
  };
}

export function jsonSuccess<T>(
  data: T,
  requestId: string,
  init: { status?: number; headers?: Record<string, string> } = {},
): NextResponse<ApiSuccess<T>> {
  return NextResponse.json<ApiSuccess<T>>(
    { success: true, data, requestId },
    { status: init.status ?? 200, headers: { ...baseHeaders(requestId), ...init.headers } },
  );
}

export function jsonFailure(error: AppError, requestId: string): NextResponse<ApiFailure> {
  const headers: Record<string, string> = { ...baseHeaders(requestId), ...error.headers };
  if (error.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(Math.max(1, Math.ceil(error.retryAfterSeconds)));
  }
  return NextResponse.json<ApiFailure>(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
      requestId,
    },
    { status: error.status, headers },
  );
}

const DB_UNAVAILABLE_CODES = new Set(["P1001", "P1002", "P1008", "P1011", "P1017", "P2024"]);
const PG_UNAVAILABLE_SQLSTATES = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "08P01",
  "53300",
  "57P01",
  "57P02",
  "57P03",
]);
const NODE_DB_CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
]);

function hasRecognizedConnectionCause(
  error: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet(),
): boolean {
  if (depth > 4 || !(error instanceof Error) || seen.has(error)) return false;
  seen.add(error);

  const withMeta = error as Error & { code?: unknown; cause?: unknown };
  if (typeof withMeta.code === "string" && NODE_DB_CONNECTION_CODES.has(withMeta.code)) {
    return true;
  }
  return (
    withMeta.cause !== undefined &&
    (isDatabaseUnavailableError(withMeta.cause, depth + 1, seen) ||
      hasRecognizedConnectionCause(withMeta.cause, depth + 1, seen))
  );
}

function isDatabaseUnavailableError(
  error: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet(),
): boolean {
  if (depth > 4 || !(error instanceof Error) || seen.has(error)) return false;
  seen.add(error);

  if (error.name === "PrismaClientInitializationError") return true;

  const withMeta = error as Error & {
    code?: unknown;
    meta?: { code?: unknown };
    cause?: unknown;
  };

  if (error.name === "PrismaClientKnownRequestError" && typeof withMeta.code === "string") {
    if (DB_UNAVAILABLE_CODES.has(withMeta.code)) return true;
    if (
      withMeta.code === "P2010" &&
      typeof withMeta.meta?.code === "string" &&
      PG_UNAVAILABLE_SQLSTATES.has(withMeta.meta.code)
    ) {
      return true;
    }
  }

  if (error.name === "PrismaClientUnknownRequestError") {
    return withMeta.cause !== undefined && hasRecognizedConnectionCause(withMeta.cause, depth + 1, seen);
  }

  return withMeta.cause !== undefined && isDatabaseUnavailableError(withMeta.cause, depth + 1, seen);
}

/** Convert anything thrown into a safe AppError. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (isDatabaseUnavailableError(error)) return serviceUnavailable(error);
  return internalError(error);
}

/**
 * Wraps a route handler with request-id handling, structured logging and the central
 * error-to-response mapping. Handlers just throw AppErrors.
 */
export function withApiHandler(routeName: string, handler: ApiHandler) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const requestId = resolveRequestId(request.headers);
    const log = logger.child({ requestId, route: routeName });
    const startedAt = Date.now();

    try {
      const response = await handler(request, { requestId, log });
      log.info("request completed", { status: response.status, durationMs: Date.now() - startedAt });
      return response;
    } catch (caught) {
      const error = toAppError(caught);
      const context = {
        status: error.status,
        errorCode: error.code,
        durationMs: Date.now() - startedAt,
        ...(error.internalDetails ? { issues: error.internalDetails } : {}),
        ...(error.status >= 500 ? { cause: serializeError(error.cause ?? caught) } : {}),
      };
      if (error.status >= 500) log.error("request failed", context);
      else log.warn("request rejected", context);
      return jsonFailure(error, requestId);
    }
  };
}

/**
 * Read and parse a JSON body with a hard size cap (enforced while streaming, so a missing or
 * lying Content-Length cannot make the server buffer a huge payload).
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const contentType = (request.headers.get("content-type") ?? "").trim();
  if (!/^application\/json(\s*;.*)?$/i.test(contentType)) throw unsupportedMediaType();

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw payloadTooLarge();

  const reader = request.body?.getReader();
  if (!reader) throw invalidJson();

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw payloadTooLarge();
    }
    chunks.push(value);
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } catch {
    throw invalidJson();
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw invalidJson();
  }
}

/**
 * Read and parse a multipart/form-data body with a hard size cap enforced while streaming,
 * so a missing or lying Content-Length cannot make the server buffer an oversized upload.
 */
export async function readMultipartFormData(request: Request, maxBytes: number): Promise<FormData> {
  const contentType = (request.headers.get("content-type") ?? "").trim();
  if (!/^multipart\/form-data(\s*;.*)?$/i.test(contentType)) {
    throw unsupportedMediaType();
  }

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw payloadTooLarge();
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw payloadTooLarge();
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw payloadTooLarge();
    }
    chunks.push(value);
  }

  const headers = new Headers();
  headers.set("content-type", contentType);
  const boundedReq = new Request(request.url, {
    method: request.method,
    headers,
    body: Buffer.concat(chunks),
  });
  return boundedReq.formData();
}
