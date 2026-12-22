import { ENQUIRY_ENDPOINT, IDEMPOTENCY_HEADER } from "@/lib/enquiry-constants";
import type { ApiResponse, EnquiryCreatedData, EnquiryRequestBody } from "@/types/enquiry-api";

export class EnquiryApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors: Record<string, string>;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    code: string;
    status: number;
    message: string;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = "EnquiryApiError";
    this.code = params.code;
    this.status = params.status;
    this.fieldErrors = params.fieldErrors ?? {};
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

/** One key per logical submission; resent unchanged on retries so the server never double-saves. */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function submitEnquiry(
  payload: EnquiryRequestBody,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<EnquiryCreatedData> {
  let response: Response;
  try {
    response = await fetch(ENQUIRY_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", [IDEMPOTENCY_HEADER]: idempotencyKey },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new EnquiryApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "We could not reach the server. Please check your connection and try again.",
    });
  }

  let body: ApiResponse<EnquiryCreatedData> | null = null;
  try {
    body = (await response.json()) as ApiResponse<EnquiryCreatedData>;
  } catch {
    body = null;
  }

  if (response.ok && body && body.success) return body.data;

  const retryHeader = Number(response.headers.get("Retry-After"));
  if (body && !body.success) {
    throw new EnquiryApiError({
      code: body.error.code,
      status: response.status,
      message: body.error.message,
      fieldErrors: body.error.fieldErrors,
      retryAfterSeconds: Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : undefined,
    });
  }

  throw new EnquiryApiError({
    code: "UNKNOWN_ERROR",
    status: response.status,
    message: "Something went wrong. Please try again.",
  });
}
