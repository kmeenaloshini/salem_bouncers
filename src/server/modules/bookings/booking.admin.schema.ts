import { z } from "zod";
import {
  BOOKING_MODELS,
  BOOKING_STATUSES,
  type BookingModelValue,
  type BookingStatusValue,
} from "@/lib/booking-constants";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

export const NOTIFICATION_STATUS_FILTERS = ["PENDING", "PROCESSING", "SENT", "FAILED", "ABANDONED"] as const;
export type NotificationStatusFilter = (typeof NOTIFICATION_STATUS_FILTERS)[number];

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatusValue, readonly BookingStatusValue[]> = {
  PENDING: ["UNDER_REVIEW", "QUOTATION_SHARED", "CONFIRMED", "CANCELLED"],
  UNDER_REVIEW: ["QUOTATION_SHARED", "CONFIRMED", "CANCELLED"],
  QUOTATION_SHARED: ["UNDER_REVIEW", "CONFIRMED", "CANCELLED"],
  CONFIRMED: ["STAFF_ASSIGNED", "COMPLETED", "CANCELLED"],
  STAFF_ASSIGNED: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function isValidBookingStatusTransition(
  from: BookingStatusValue,
  to: BookingStatusValue,
): boolean {
  return ALLOWED_BOOKING_TRANSITIONS[from].includes(to);
}

export interface AdminBookingListQuery {
  q?: string;
  status?: BookingStatusValue;
  bookingModel?: BookingModelValue;
  notificationStatus?: NotificationStatusFilter;
  page: number;
  pageSize: number;
}

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const enumFilter = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((value) => {
    const cleaned = emptyToUndefined(value);
    if (typeof cleaned === "string" && cleaned.toUpperCase() === "ALL") return undefined;
    return typeof cleaned === "string" ? cleaned.toUpperCase() : cleaned;
  }, z.enum(values).optional());

const listQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().max(100, "Search query is too long.").optional()),
  status: enumFilter(BOOKING_STATUSES),
  bookingModel: enumFilter(BOOKING_MODELS),
  notificationStatus: enumFilter(NOTIFICATION_STATUS_FILTERS),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).default(1)),
  pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(20)),
});

const bookingIdSchema = z.string().uuid("Invalid booking ID.");

const statusUpdateSchema = z.strictObject(
  {
    status: z.enum(BOOKING_STATUSES, { error: "Select a valid booking status." }),
    note: z
      .string({ error: "Note must be text." })
      .max(1000, "Note is too long.")
      .nullish()
      .transform((v) => normalizeMultiLine(v ?? ""))
      .pipe(z.string().max(500, "Note must be 500 characters or fewer."))
      .transform((v) => (v === "" ? undefined : v)),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

const optionalTrimmedText = (maxLen: number, label: string) =>
  z
    .string({ error: `${label} must be text.` })
    .max(maxLen * 2, `${label} is too long.`)
    .nullish()
    .transform((v) => normalizeMultiLine(v ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be ${maxLen} characters or fewer.`))
    .transform((v) => (v === "" ? undefined : v))
    .optional();

const quotedAmountField = z.coerce
  .number({ error: "Enter a valid quotation amount." })
  .int("Quotation amount must be a whole rupee amount.")
  .min(1, "Quotation amount must be at least ₹1.")
  .max(100_000_000, "Quotation amount is too large.");

const existingPackageQuotationSchema = z.strictObject(
  {
    mode: z.literal("EXISTING_PACKAGE"),
    packageId: z.string().uuid("Select a valid package."),
    quotedAmountInr: quotedAmountField.optional(),
    quotationNotes: optionalTrimmedText(1000, "Quotation notes"),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

const customQuotationSchema = z.strictObject(
  {
    mode: z.literal("CUSTOM").optional().default("CUSTOM"),
    quotedAmountInr: quotedAmountField,
    serviceDetails: optionalTrimmedText(500, "Service details"),
    staffDetails: optionalTrimmedText(300, "Staff details"),
    includedStaffCount: z.coerce
      .number({ error: "Staff count must be a whole number." })
      .int("Staff count must be a whole number.")
      .min(1, "Staff count must be at least 1.")
      .max(500, "Staff count is too large.")
      .optional(),
    durationLabel: optionalTrimmedText(100, "Duration"),
    quotationNotes: optionalTrimmedText(1000, "Quotation notes"),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

export type AdminBookingQuotationInput =
  | z.infer<typeof existingPackageQuotationSchema>
  | z.infer<typeof customQuotationSchema>;

const quotationUpdateSchema = z.union([existingPackageQuotationSchema, customQuotationSchema]);

export function parseAdminBookingListQuery(searchParams: URLSearchParams): AdminBookingListQuery {
  const result = listQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    bookingModel: searchParams.get("bookingModel") ?? undefined,
    notificationStatus: searchParams.get("notificationStatus") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

export function parseAdminBookingId(id: string): string {
  const result = bookingIdSchema.safeParse(id);
  if (!result.success) throw validationError({ id: "Invalid booking ID." });
  return result.data;
}

export function parseAdminBookingStatusUpdate(raw: unknown) {
  const result = statusUpdateSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

export function parseAdminBookingQuotationUpdate(raw: unknown) {
  const result = quotationUpdateSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}
