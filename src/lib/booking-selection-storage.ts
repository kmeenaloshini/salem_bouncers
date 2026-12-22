import {
  BOOKING_DURATION_OPTIONS,
  BOOKING_EVENT_TYPES,
  type BookingModelValue,
} from "@/lib/booking-constants";
import { DEFAULT_COUNTRY_ISO } from "@/lib/enquiry-constants";

const STORAGE_KEY = "salem-bouncers:consultancy-staff:v1";
const DRAFT_STORAGE_KEY = "salem-bouncers:booking-draft:v1";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BookingDraftState {
  fullName: string;
  email: string;
  countryIso: string;
  mobileNumber: string;
  eventType: string;
  eventDate: string;
  startTime: string;
  duration: string;
  endDate: string;
  staffCount: string;
  venue: string;
  bookingModel: BookingModelValue;
  selectedServices: string[];
  selectedStaffIds: string[];
  packageQuantities: Record<string, number>;
  notes: string;
}

export const INITIAL_BOOKING_DRAFT: BookingDraftState = {
  fullName: "",
  email: "",
  countryIso: DEFAULT_COUNTRY_ISO,
  mobileNumber: "",
  eventType: BOOKING_EVENT_TYPES[0],
  eventDate: "",
  startTime: "",
  duration: BOOKING_DURATION_OPTIONS[0],
  endDate: "",
  staffCount: "1",
  venue: "",
  bookingModel: "CONSULTANCY",
  selectedServices: [],
  selectedStaffIds: [],
  packageQuantities: {},
  notes: "",
};

export function readSelectedStaffIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((v): v is string => typeof v === "string" && UUID_PATTERN.test(v)))];
  } catch {
    return [];
  }
}

export function writeSelectedStaffIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const clean = [...new Set(ids.filter((v) => UUID_PATTERN.test(v)))];
    if (clean.length === 0) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

export function clearSelectedStaffIds(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === "string" && v.length > 0))];
}

function asPackageQuantities(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (UUID_PATTERN.test(k) && typeof v === "number" && Number.isFinite(v) && v >= 1) {
      out[k] = Math.min(50, Math.floor(v));
    }
  }
  return out;
}

export function readBookingDraft(): BookingDraftState {
  const storedStaff = readSelectedStaffIds();
  if (typeof window === "undefined") {
    return { ...INITIAL_BOOKING_DRAFT, selectedStaffIds: storedStaff };
  }

  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return { ...INITIAL_BOOKING_DRAFT, selectedStaffIds: storedStaff };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...INITIAL_BOOKING_DRAFT, selectedStaffIds: storedStaff };
    }

    const draftStaff = asStringArray(parsed.selectedStaffIds).filter((id) => UUID_PATTERN.test(id));
    const mergedStaff = [...new Set([...draftStaff, ...storedStaff])];

    return {
      fullName: asString(parsed.fullName, INITIAL_BOOKING_DRAFT.fullName),
      email: asString(parsed.email, INITIAL_BOOKING_DRAFT.email),
      countryIso: asString(parsed.countryIso, INITIAL_BOOKING_DRAFT.countryIso) || DEFAULT_COUNTRY_ISO,
      mobileNumber: asString(parsed.mobileNumber, INITIAL_BOOKING_DRAFT.mobileNumber),
      eventType: asString(parsed.eventType, INITIAL_BOOKING_DRAFT.eventType) || BOOKING_EVENT_TYPES[0],
      eventDate: asString(parsed.eventDate, INITIAL_BOOKING_DRAFT.eventDate),
      startTime: asString(parsed.startTime, INITIAL_BOOKING_DRAFT.startTime),
      duration: asString(parsed.duration, INITIAL_BOOKING_DRAFT.duration) || BOOKING_DURATION_OPTIONS[0],
      endDate: asString(parsed.endDate, INITIAL_BOOKING_DRAFT.endDate),
      staffCount: asString(parsed.staffCount, INITIAL_BOOKING_DRAFT.staffCount) || "1",
      venue: asString(parsed.venue, INITIAL_BOOKING_DRAFT.venue),
      bookingModel: parsed.bookingModel === "PACKAGE" ? "PACKAGE" : "CONSULTANCY",
      selectedServices: asStringArray(parsed.selectedServices),
      selectedStaffIds: mergedStaff,
      packageQuantities: asPackageQuantities(parsed.packageQuantities),
      notes: asString(parsed.notes, INITIAL_BOOKING_DRAFT.notes),
    };
  } catch {
    return { ...INITIAL_BOOKING_DRAFT, selectedStaffIds: storedStaff };
  }
}

export function writeBookingDraft(draft: BookingDraftState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
  writeSelectedStaffIds(draft.selectedStaffIds);
}

export function clearBookingDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  clearSelectedStaffIds();
}
