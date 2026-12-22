import {
  filterEligibleConsultancyStaff,
  filterEligiblePackages,
} from "@/lib/booking-catalog-filter";
import {
  BOOKING_CATALOG_ENDPOINT,
  BOOKING_ENDPOINT,
  BOOKING_TRACK_ENDPOINT,
  type BookingModelValue,
} from "@/lib/booking-constants";
import { IDEMPOTENCY_HEADER } from "@/lib/enquiry-constants";
import type {
  BookingCatalogData,
  BookingCreatedData,
  BookingRequestBody,
  BookingTrackingData,
  BookingTrackRequestBody,
} from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";

export class BookingApiError extends Error {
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
    this.name = "BookingApiError";
    this.code = params.code;
    this.status = params.status;
    this.fieldErrors = params.fieldErrors ?? {};
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    body = null;
  }

  if (response.ok && body && body.success) return body.data;

  const retryHeader = Number(response.headers.get("Retry-After"));
  if (body && !body.success) {
    throw new BookingApiError({
      code: body.error.code,
      status: response.status,
      message: body.error.message,
      fieldErrors: body.error.fieldErrors,
      retryAfterSeconds: Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : undefined,
    });
  }

  throw new BookingApiError({
    code: "UNKNOWN_ERROR",
    status: response.status,
    message: "Something went wrong. Please try again.",
  });
}

export interface BookingCatalogFilters {
  mode?: BookingModelValue;
  serviceSlugs?: string[];
  servicesOnly?: boolean;
  eventDate?: string;
  endDate?: string;
  startTime?: string;
  duration?: string;
}

export const CATALOG_CACHE_TTL_MS = 60_000;
const CATALOG_STALE_MAX_MS = 10 * 60_000;
const CATALOG_STORAGE_PREFIX = "sb_catalog_v1:";
const catalogCache = new Map<string, { expiresAt: number; storedAt: number; data: BookingCatalogData }>();
const inFlightCatalog = new Map<string, Promise<BookingCatalogData>>();

function hasAvailabilityFilters(filters?: BookingCatalogFilters): boolean {
  return Boolean(
    filters?.eventDate ||
      filters?.endDate ||
      filters?.startTime ||
      filters?.duration,
  );
}

function isValidCatalogData(raw: unknown): raw is BookingCatalogData {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return (
    Array.isArray(obj.services) &&
    Array.isArray(obj.staff) &&
    Array.isArray(obj.packages)
  );
}

function readStorageCatalog(key: string): { expiresAt: number; storedAt: number; data: BookingCatalogData } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CATALOG_STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    let parsed: { expiresAt?: unknown; storedAt?: unknown; data?: unknown };
    try {
      parsed = JSON.parse(raw) as {
        expiresAt?: unknown;
        storedAt?: unknown;
        data?: unknown;
      };
    } catch {
      window.sessionStorage.removeItem(`${CATALOG_STORAGE_PREFIX}${key}`);
      return null;
    }
    if (
      typeof parsed.expiresAt !== "number" ||
      !Number.isFinite(parsed.expiresAt) ||
      typeof parsed.storedAt !== "number" ||
      !Number.isFinite(parsed.storedAt) ||
      !isValidCatalogData(parsed.data)
    ) {
      window.sessionStorage.removeItem(`${CATALOG_STORAGE_PREFIX}${key}`);
      return null;
    }
    if (Date.now() - parsed.storedAt > CATALOG_STALE_MAX_MS) {
      window.sessionStorage.removeItem(`${CATALOG_STORAGE_PREFIX}${key}`);
      return null;
    }
    return { expiresAt: parsed.expiresAt, storedAt: parsed.storedAt, data: parsed.data };
  } catch {
    return null;
  }
}

function writeStorageCatalog(
  key: string,
  entry: { expiresAt: number; storedAt: number; data: BookingCatalogData },
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${CATALOG_STORAGE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore quota / private-mode storage errors safely.
  }
}

function deriveCatalogFromFull(
  full: BookingCatalogData,
  filters?: BookingCatalogFilters,
): BookingCatalogData | null {
  if (hasAvailabilityFilters(filters) || filters?.mode) return null;
  if (filters?.servicesOnly) {
    return { services: full.services, staff: [], packages: [] };
  }
  const slugs = filters?.serviceSlugs?.map((s) => s.trim()).filter(Boolean) ?? [];
  if (slugs.length === 0) {
    return full;
  }
  return {
    services: full.services,
    staff: filterEligibleConsultancyStaff(full.staff, slugs),
    packages: filterEligiblePackages(full.packages, slugs),
  };
}

export function clearBookingCatalogCache(): void {
  catalogCache.clear();
  inFlightCatalog.clear();
  if (typeof window !== "undefined") {
    try {
      const toDelete: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(CATALOG_STORAGE_PREFIX)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
      // Ignore storage access errors.
    }
  }
}

function buildCatalogUrl(filters?: BookingCatalogFilters): string {
  const params = new URLSearchParams();
  if (filters?.servicesOnly) {
    params.set("servicesOnly", "1");
  } else {
    if (filters?.mode) params.set("mode", filters.mode);
    if (filters?.serviceSlugs && filters.serviceSlugs.length > 0) {
      const cleanSlugs = [...new Set(filters.serviceSlugs.map((s) => s.trim()).filter(Boolean))].sort();
      if (cleanSlugs.length > 0) params.set("serviceSlugs", cleanSlugs.join(","));
    }
  }
  if (filters?.eventDate) params.set("eventDate", filters.eventDate);
  if (filters?.endDate) params.set("endDate", filters.endDate);
  if (filters?.startTime) params.set("startTime", filters.startTime);
  if (filters?.duration) params.set("duration", filters.duration);
  const query = params.toString();
  return query ? `${BOOKING_CATALOG_ENDPOINT}?${query}` : BOOKING_CATALOG_ENDPOINT;
}

export function peekBookingCatalogCache(
  filters?: BookingCatalogFilters,
): { data: BookingCatalogData; isStale: boolean } | null {
  const now = Date.now();
  const url = buildCatalogUrl(filters);
  const mem = catalogCache.get(url);
  if (mem && now - mem.storedAt <= CATALOG_STALE_MAX_MS) {
    return { data: mem.data, isStale: mem.expiresAt <= now };
  }

  if (!hasAvailabilityFilters(filters)) {
    const stored = readStorageCatalog(url);
    if (stored) {
      catalogCache.set(url, stored);
      return { data: stored.data, isStale: stored.expiresAt <= now };
    }

    // Derive servicesOnly or serviceSlugs-only from cached full unfiltered catalog.
    if (url !== BOOKING_CATALOG_ENDPOINT && !filters?.mode) {
      const fullEntry =
        catalogCache.get(BOOKING_CATALOG_ENDPOINT) ?? readStorageCatalog(BOOKING_CATALOG_ENDPOINT);
      if (fullEntry && now - fullEntry.storedAt <= CATALOG_STALE_MAX_MS) {
        catalogCache.set(BOOKING_CATALOG_ENDPOINT, fullEntry);
        const derived = deriveCatalogFromFull(fullEntry.data, filters);
        if (derived) {
          return { data: derived, isStale: fullEntry.expiresAt <= now };
        }
      }
    }
  }

  return null;
}

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener("abort", onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

export async function fetchBookingCatalog(
  signal?: AbortSignal,
  filters?: BookingCatalogFilters,
  options?: { forceRefresh?: boolean; ttlMs?: number },
): Promise<BookingCatalogData> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const url = buildCatalogUrl(filters);
  const ttlMs = options?.ttlMs ?? CATALOG_CACHE_TTL_MS;

  if (!options?.forceRefresh) {
    const peeked = peekBookingCatalogCache(filters);
    if (peeked && !peeked.isStale) {
      return peeked.data;
    }
  }

  let requestPromise = inFlightCatalog.get(url);
  if (!requestPromise) {
    requestPromise = (async () => {
      let response: Response;
      try {
        response = await fetch(url, { cache: "no-store" });
      } catch {
        throw new BookingApiError({
          code: "NETWORK_ERROR",
          status: 0,
          message: "Could not load booking options. Please refresh and try again.",
        });
      }
      const data = await parseApiResponse<BookingCatalogData>(response);
      const storedAt = Date.now();
      const entry = { expiresAt: storedAt + ttlMs, storedAt, data };
      catalogCache.set(url, entry);
      if (!hasAvailabilityFilters(filters)) {
        writeStorageCatalog(url, entry);
      }
      return data;
    })().finally(() => {
      inFlightCatalog.delete(url);
    });
    inFlightCatalog.set(url, requestPromise);
  }

  return raceWithSignal(requestPromise, signal);
}

export async function submitBooking(
  payload: BookingRequestBody,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<BookingCreatedData> {
  let response: Response;
  try {
    response = await fetch(BOOKING_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", [IDEMPOTENCY_HEADER]: idempotencyKey },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new BookingApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "We could not reach the server. Please check your connection and try again.",
    });
  }
  return parseApiResponse<BookingCreatedData>(response);
}

export async function trackBooking(
  payload: BookingTrackRequestBody,
  signal?: AbortSignal,
): Promise<BookingTrackingData> {
  let response: Response;
  try {
    response = await fetch(BOOKING_TRACK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new BookingApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "We could not reach the server. Please check your connection and try again.",
    });
  }
  return parseApiResponse<BookingTrackingData>(response);
}
