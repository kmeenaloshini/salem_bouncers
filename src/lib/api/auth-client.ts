import type { ApiResponse } from "@/types/enquiry-api";

export interface AdminUserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
}

export class AuthApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(params: {
    code: string;
    status: number;
    message: string;
    fieldErrors?: Record<string, string>;
  }) {
    super(params.message);
    this.name = "AuthApiError";
    this.code = params.code;
    this.status = params.status;
    this.fieldErrors = params.fieldErrors ?? {};
  }
}

async function parseAuthResponse<T>(response: Response): Promise<T> {
  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    body = null;
  }

  if (response.ok && body && body.success) {
    return body.data;
  }

  if (body && !body.success) {
    throw new AuthApiError({
      code: body.error.code,
      status: response.status,
      message: body.error.message,
      fieldErrors: body.error.fieldErrors,
    });
  }

  throw new AuthApiError({
    code: "UNKNOWN_ERROR",
    status: response.status,
    message: "Authentication request failed. Please try again.",
  });
}

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<AdminUserProfile> {
  let response: Response;
  try {
    response = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AuthApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "Could not reach the server. Please check your connection and try again.",
    });
  }

  const data = await parseAuthResponse<{ user: AdminUserProfile }>(response);
  return data.user;
}

export async function logoutAdmin(): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new AuthApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "Could not reach the server to sign out.",
    });
  }

  await parseAuthResponse<{ loggedOut: boolean }>(response);
}

export async function fetchCurrentAdmin(signal?: AbortSignal): Promise<AdminUserProfile> {
  let response: Response;
  try {
    response = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AuthApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "Could not verify your session.",
    });
  }

  const data = await parseAuthResponse<{ user: AdminUserProfile }>(response);
  return data.user;
}
