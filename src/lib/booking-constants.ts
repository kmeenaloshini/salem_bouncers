/**
 * Constants shared by the customer Booking / Tracking UI and API.
 * Must stay free of server-only imports.
 */

export const BOOKING_ENDPOINT = "/api/v1/bookings";
export const BOOKING_CATALOG_ENDPOINT = "/api/v1/bookings/catalog";
export const BOOKING_TRACK_ENDPOINT = "/api/v1/bookings/track";

export const BOOKING_MODELS = ["CONSULTANCY", "PACKAGE"] as const;
export type BookingModelValue = (typeof BOOKING_MODELS)[number];

export const BOOKING_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "STAFF_ASSIGNED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type BookingStatusValue = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatusValue, string> = {
  PENDING: "Pending",
  UNDER_REVIEW: "Under Review",
  QUOTATION_SHARED: "Quotation Shared",
  CONFIRMED: "Confirmed",
  STAFF_ASSIGNED: "Staff Assigned",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const BOOKING_EVENT_TYPES = [
  "Wedding",
  "Celebrity / VIP event",
  "Corporate / Concert",
  "Private security",
] as const;

export const BOOKING_DURATION_OPTIONS = [
  "4 hours",
  "6 hours",
  "8 hours",
  "12 hours",
  "Full day",
  "Multiple days",
] as const;

export const BOOKING_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 254,
  venueMin: 3,
  venueMax: 300,
  notesMax: 2000,
  maxStaffCount: 500,
  maxSelectedStaff: 50,
  maxSelectedPackages: 20,
  maxPackageQuantity: 50,
  maxBodyBytes: 32 * 1024,
} as const;
