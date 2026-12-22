/**
 * Constants shared by the browser form and the API.
 * This file must stay free of server-only imports.
 */

export const ENQUIRY_ENDPOINT = "/api/v1/enquiries";
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** Hidden field real visitors never fill in. Bots usually do. */
export const HONEYPOT_FIELD = "website";

export const DEFAULT_COUNTRY_ISO = "IN";

export const ENQUIRY_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 254,
  messageMax: 2000,
  mobileInputMax: 25,
  maxBodyBytes: 16 * 1024,
} as const;

/**
 * The consent wording shown next to the checkbox. Whenever this text changes in a
 * meaningful way, bump CONSENT_VERSION so stored enquiries record which wording
 * the customer actually agreed to.
 */
export const CONSENT_VERSION = "2026-12-v1";
export const CONSENT_TEXT =
  "I agree that Salem Bouncers may store my details and contact me by phone or email about this enquiry.";

/** Matches Prisma `EnquiryStatus` enum in prisma/schema.prisma. */
export const ENQUIRY_STATUSES = [
  "NEW",
  "IN_PROGRESS",
  "CONTACTED",
  "RESOLVED",
  "CLOSED",
  "SPAM",
] as const;

export type EnquiryStatusValue = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatusValue, string> = {
  NEW: "New",
  IN_PROGRESS: "In Progress",
  CONTACTED: "Contacted",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
  SPAM: "Spam",
};
