import { z } from "zod";
import { parseAvailabilityInterval } from "@/lib/booking-interval";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine((v) => v === undefined || ISO_DATE_RE.test(v), {
    message: "Date must be in YYYY-MM-DD format.",
  });

const listQuerySchema = z.object({
  staffProfileId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === "" || v === "ALL" ? undefined : v))
    .refine((v) => v === undefined || z.string().uuid().safeParse(v).success, {
      message: "Invalid staff ID filter.",
    }),
  from: optionalIsoDate,
  to: optionalIsoDate,
  includeCancelled: z
    .string()
    .optional()
    .transform((v) => v === "true"),
});

const availabilityInputObject = z
  .strictObject(
    {
      staffProfileId: z.string().uuid("Select a valid staff member."),
      date: z.string().regex(ISO_DATE_RE, "Start date must be in YYYY-MM-DD format."),
      endDate: z
        .string()
        .regex(ISO_DATE_RE, "End date must be in YYYY-MM-DD format.")
        .nullish()
        .transform((v) => v ?? null),
      isFullDay: z.boolean().default(false),
      startTime: z
        .string()
        .regex(TIME_24H_RE, "Start time must be in HH:MM (24-hour) format.")
        .nullish()
        .transform((v) => v ?? null),
      endTime: z
        .string()
        .regex(TIME_24H_RE, "End time must be in HH:MM (24-hour) format.")
        .nullish()
        .transform((v) => v ?? null),
      reason: z
        .string({ error: "Reason must be text." })
        .max(1000, "Reason is too long.")
        .nullish()
        .transform((v) => normalizeMultiLine(v ?? ""))
        .pipe(z.string().max(500, "Reason must be 500 characters or fewer."))
        .transform((v) => (v === "" ? null : v))
        .optional(),
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? "Unexpected field in request."
          : "Request body must be a JSON object.",
    },
  )
  .superRefine((val, ctx) => {
    if (val.endDate && val.endDate < val.date) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be earlier than start date.",
      });
      return;
    }

    if (!val.isFullDay) {
      if (!val.startTime || !val.endTime) {
        ctx.addIssue({
          code: "custom",
          path: ["startTime"],
          message: "Start time and end time are required for partial-day unavailability.",
        });
        return;
      }

      const { startAt, endAt } = parseAvailabilityInterval(val);
      if (endAt.getTime() <= startAt.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["endTime"],
          message: "End time must be after start time.",
        });
      }
    }
  });

const availabilityPatchSchema = z.union([
  z.strictObject({ isActive: z.boolean() }),
  availabilityInputObject,
]);

export type AdminAvailabilityListQuery = z.infer<typeof listQuerySchema>;
export type AdminAvailabilityCreateInput = z.infer<typeof availabilityInputObject>;
export type AdminAvailabilityPatchInput = z.infer<typeof availabilityPatchSchema>;

export function parseAdminAvailabilityId(id: string): string {
  const res = z.string().uuid("Invalid availability ID.").safeParse(id);
  if (!res.success) throw validationError({ id: "Invalid availability ID." });
  return res.data;
}

export function parseAdminAvailabilityListQuery(searchParams: URLSearchParams): AdminAvailabilityListQuery {
  const res = listQuerySchema.safeParse({
    staffProfileId: searchParams.get("staffProfileId") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    includeCancelled: searchParams.get("includeCancelled") ?? undefined,
  });
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminAvailabilityCreate(raw: unknown): AdminAvailabilityCreateInput {
  const res = availabilityInputObject.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminAvailabilityPatch(raw: unknown): AdminAvailabilityPatchInput {
  const res = availabilityPatchSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
