import { z } from "zod";
import {
  BOOKING_DURATION_OPTIONS,
  BOOKING_EVENT_TYPES,
  BOOKING_LIMITS,
  BOOKING_MODELS,
  type BookingModelValue,
} from "@/lib/booking-constants";
import { HONEYPOT_FIELD } from "@/lib/enquiry-constants";
import { validationError } from "@/server/lib/errors";
import {
  isSupportedCountry,
  parseMobileNumber,
  PHONE_ERROR_MESSAGES,
  type ParsedPhone,
} from "@/server/lib/phone";
import {
  normalizeMultiLine,
  normalizeSingleLine,
  zodIssuesToFieldErrors,
} from "@/server/modules/enquiries/enquiry.schema";

const requiredText = (requiredMessage: string, invalidTypeMessage: string) =>
  z.string({
    error: (issue) => (issue.input === undefined ? requiredMessage : invalidTypeMessage),
  });

const optionalText = (invalidTypeMessage: string) => z.string({ error: invalidTypeMessage });

const NAME_PATTERN = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'’-]*$", "u");
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const BOOKING_REF_PATTERN = /^SB-BKG-[0-9]{6,}$/;

function isValidCalendarDate(isoDate: string): boolean {
  if (!DATE_PATTERN.test(isoDate)) return false;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function todayIsoInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

const fullNameSchema = requiredText("Full name is required.", "Full name must be text.")
  .max(BOOKING_LIMITS.fullNameMax * 3, "Full name is too long.")
  .transform(normalizeSingleLine)
  .pipe(
    z
      .string()
      .min(BOOKING_LIMITS.fullNameMin, `Full name must be at least ${BOOKING_LIMITS.fullNameMin} characters.`)
      .max(BOOKING_LIMITS.fullNameMax, `Full name must be ${BOOKING_LIMITS.fullNameMax} characters or fewer.`)
      .regex(NAME_PATTERN, "Full name contains characters that are not allowed."),
  );

const countryIsoSchema = requiredText("Country is required.", "Select a valid country.")
  .trim()
  .length(2, "Select a valid country.")
  .transform((value) => value.toUpperCase())
  .refine((value) => isSupportedCountry(value), "Select a valid country.");

const mobileNumberSchema = requiredText("Mobile number is required.", "Enter a valid mobile number.")
  .trim()
  .min(1, "Mobile number is required.")
  .min(4, "Enter a valid mobile number.")
  .max(25, "Enter a valid mobile number.")
  .regex(/^[0-9+()\-.\s]+$/, "Mobile number may contain only digits, spaces and + ( ) - .");

const requiredEmailSchema = requiredText("Email address is required.", "Email address must be text.")
  .trim()
  .min(1, "Email address is required.")
  .max(BOOKING_LIMITS.emailMax, "Email address is too long.")
  .transform((value) => value.toLowerCase())
  .pipe(z.string().email("Enter a valid email address."));

const dateFieldSchema = (label: string) =>
  requiredText(`${label} is required.`, `${label} must be a date string.`)
    .trim()
    .refine(isValidCalendarDate, `Enter a valid ${label.toLowerCase()} (YYYY-MM-DD).`);

const optionalEndDateSchema = optionalText("End date must be a date string.")
  .nullish()
  .transform((v) => (v ?? "").trim())
  .transform((v) => (v === "" ? undefined : v))
  .refine((v) => v === undefined || isValidCalendarDate(v), "Enter a valid end date (YYYY-MM-DD).");

const venueSchema = requiredText("Venue / location is required.", "Venue / location must be text.")
  .max(BOOKING_LIMITS.venueMax * 2, "Venue / location is too long.")
  .transform(normalizeSingleLine)
  .pipe(
    z
      .string()
      .min(BOOKING_LIMITS.venueMin, `Venue must be at least ${BOOKING_LIMITS.venueMin} characters.`)
      .max(BOOKING_LIMITS.venueMax, `Venue must be ${BOOKING_LIMITS.venueMax} characters or fewer.`),
  );

const optionalNotesSchema = optionalText("Notes must be text.")
  .max(BOOKING_LIMITS.notesMax * 2, `Notes must be ${BOOKING_LIMITS.notesMax} characters or fewer.`)
  .nullish()
  .transform((v) => normalizeMultiLine(v ?? ""))
  .pipe(z.string().max(BOOKING_LIMITS.notesMax, `Notes must be ${BOOKING_LIMITS.notesMax} characters or fewer.`))
  .transform((v) => (v === "" ? undefined : v));

const packageSelectionSchema = z.strictObject({
  packageId: z.string().uuid("Invalid package selection."),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(BOOKING_LIMITS.maxPackageQuantity, `Quantity cannot exceed ${BOOKING_LIMITS.maxPackageQuantity}.`),
});

export interface ParsedBookingInput {
  fullName: string;
  phone: ParsedPhone;
  email: string;
  bookingModel: BookingModelValue;
  eventType: string;
  eventDate: string;
  endDate?: string;
  startTime: string;
  duration: string;
  venue: string;
  staffCount: number;
  serviceSlugs: string[];
  selectedStaffIds: string[];
  selectedPackages: { packageId: string; quantity: number }[];
  notes?: string;
}

const bookingInputSchema = z
  .strictObject(
    {
      fullName: fullNameSchema,
      countryIso: countryIsoSchema,
      mobileNumber: mobileNumberSchema,
      email: requiredEmailSchema,
      bookingModel: z.enum(BOOKING_MODELS, { error: "Select Consultancy or Package booking model." }),
      eventType: optionalText("Event type must be text.")
        .nullish()
        .transform((v) => normalizeSingleLine(v ?? ""))
        .pipe(z.string().max(100, "Event type must be 100 characters or fewer."))
        .transform((v) => (v === "" ? undefined : v)),
      eventDate: dateFieldSchema("Event date"),
      endDate: optionalEndDateSchema,
      startTime: requiredText("Start time is required.", "Start time must be text.")
        .trim()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid start time (HH:MM)."),
      duration: z.enum(BOOKING_DURATION_OPTIONS, { error: "Select a valid duration." }),
      venue: venueSchema,
      staffCount: z.coerce
        .number({ error: "Enter the number of staff required." })
        .int("Number of staff must be a whole number.")
        .min(1, "At least 1 staff member is required.")
        .max(BOOKING_LIMITS.maxStaffCount, `Number of staff cannot exceed ${BOOKING_LIMITS.maxStaffCount}.`),
      serviceSlugs: z
        .array(z.string().trim().min(1).max(64), { error: "Select at least one service." })
        .min(1, "Select at least one service.")
        .max(20, "Too many services selected.")
        .transform((list) => [...new Set(list)]),
      selectedStaffIds: z
        .array(z.string().uuid("Invalid staff selection."))
        .max(BOOKING_LIMITS.maxSelectedStaff, `You can select up to ${BOOKING_LIMITS.maxSelectedStaff} staff profiles.`)
        .optional()
        .default([])
        .transform((list) => [...new Set(list)]),
      selectedPackages: z
        .array(packageSelectionSchema)
        .max(BOOKING_LIMITS.maxSelectedPackages, `You can select up to ${BOOKING_LIMITS.maxSelectedPackages} packages.`)
        .optional()
        .default([]),
      notes: optionalNotesSchema,
      [HONEYPOT_FIELD]: z.string().max(200).optional(),
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? "Unexpected field in request."
          : "Request body must be a JSON object.",
    },
  )
  .transform((data, ctx): ParsedBookingInput => {
    const phone = parseMobileNumber(data.mobileNumber, data.countryIso);
    if (!phone.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["mobileNumber"],
        message: PHONE_ERROR_MESSAGES[phone.reason],
      });
      return z.NEVER;
    }

    const today = todayIsoInIndia();
    if (data.eventDate < today) {
      ctx.addIssue({
        code: "custom",
        path: ["eventDate"],
        message: "Event date cannot be in the past.",
      });
      return z.NEVER;
    }

    if (data.duration === "Multiple days" && !data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date is required for multi-day events.",
      });
      return z.NEVER;
    }

    if (data.endDate && data.endDate < data.eventDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be earlier than the event date.",
      });
      return z.NEVER;
    }

    if (data.bookingModel === "CONSULTANCY") {
      if (data.selectedPackages.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedPackages"],
          message: "Packages cannot be selected under the Consultancy booking model.",
        });
        return z.NEVER;
      }
      if (data.selectedStaffIds.length > data.staffCount) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedStaffIds"],
          message: `You can select at most ${data.staffCount} staff member(s) matching your requested staff count.`,
        });
        return z.NEVER;
      }
    }

    if (data.bookingModel === "PACKAGE") {
      if (data.selectedStaffIds.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedStaffIds"],
          message: "Individual staff cannot be selected under the Package booking model.",
        });
        return z.NEVER;
      }
      if (data.selectedPackages.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedPackages"],
          message: "Select at least one package for a Package booking.",
        });
        return z.NEVER;
      }
      const seen = new Set<string>();
      for (const item of data.selectedPackages) {
        if (seen.has(item.packageId)) {
          ctx.addIssue({
            code: "custom",
            path: ["selectedPackages"],
            message: "Duplicate package selections are not allowed.",
          });
          return z.NEVER;
        }
        seen.add(item.packageId);
      }
    }

    return {
      fullName: data.fullName,
      phone: phone.value,
      email: data.email,
      bookingModel: data.bookingModel,
      eventType: data.eventType ?? data.serviceSlugs.join(", ").slice(0, 100),
      eventDate: data.eventDate,
      endDate: data.endDate,
      startTime: data.startTime,
      duration: data.duration,
      venue: data.venue,
      staffCount: data.staffCount,
      serviceSlugs: data.serviceSlugs,
      selectedStaffIds: data.selectedStaffIds,
      selectedPackages: data.selectedPackages,
      notes: data.notes,
    };
  });

export function parseBookingInput(raw: unknown): ParsedBookingInput {
  const result = bookingInputSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

const trackInputSchema = z.strictObject(
  {
    referenceNumber: requiredText("Booking reference is required.", "Booking reference must be text.")
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(
        z
          .string()
          .regex(BOOKING_REF_PATTERN, "Enter a valid booking reference (e.g. SB-BKG-001001)."),
      ),
    email: requiredEmailSchema,
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

export function parseBookingTrackInput(raw: unknown): { referenceNumber: string; email: string } {
  const result = trackInputSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

const catalogFilterSchema = z.object({
  minHeight: z.coerce.number().int().min(100).max(250).optional(),
  maxHeight: z.coerce.number().int().min(100).max(250).optional(),
  minWeight: z.coerce.number().int().min(30).max(250).optional(),
  maxWeight: z.coerce.number().int().min(30).max(250).optional(),
  gender: z.enum(["Male", "Female"]).optional(),
  service: z.string().trim().min(1).max(100).optional(),
  mode: z.enum(BOOKING_MODELS).optional(),
  serviceSlugs: z
    .array(z.string().trim().min(1).max(64))
    .max(20)
    .optional(),
  servicesOnly: z.literal(true).optional(),
  eventDate: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Enter a valid event date (YYYY-MM-DD).")
    .optional(),
  endDate: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Enter a valid end date (YYYY-MM-DD).")
    .optional(),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid start time (HH:MM).")
    .optional(),
  duration: z.enum(BOOKING_DURATION_OPTIONS).optional(),
});

export type CatalogFilterQuery = z.infer<typeof catalogFilterSchema>;

export function parseCatalogFilterQuery(searchParams: URLSearchParams): CatalogFilterQuery {
  const clean = (key: string) => {
    const val = searchParams.get(key)?.trim();
    return val ? val : undefined;
  };
  const rawSlugs = searchParams.get("serviceSlugs")?.trim();
  const serviceSlugs = rawSlugs
    ? [...new Set(rawSlugs.split(",").map((s) => s.trim()).filter(Boolean))]
    : undefined;
  const rawServicesOnly = searchParams.get("servicesOnly")?.trim();
  const servicesOnly = rawServicesOnly === "1" || rawServicesOnly === "true" ? true : undefined;
  const mode = clean("mode");

  const result = catalogFilterSchema.safeParse({
    minHeight: clean("minHeight"),
    maxHeight: clean("maxHeight"),
    minWeight: clean("minWeight"),
    maxWeight: clean("maxWeight"),
    gender: clean("gender"),
    service: clean("service"),
    ...(mode ? { mode } : {}),
    ...(serviceSlugs && serviceSlugs.length > 0 ? { serviceSlugs } : {}),
    ...(servicesOnly ? { servicesOnly } : {}),
    eventDate: clean("eventDate"),
    endDate: clean("endDate"),
    startTime: clean("startTime"),
    duration: clean("duration"),
  });
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}
