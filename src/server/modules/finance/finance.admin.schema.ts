import { z } from "zod";
import { computeCommissionInr } from "@/lib/finance-math";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";
import {
  ADMIN_REPORT_TYPES,
  FINANCE_PAYMENT_METHODS,
  type AdminReportType,
  type FinancePaymentMethodValue,
} from "@/types/finance-api";

export { computeCommissionInr };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_INR_AMOUNT = 100_000_000;

const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine((v) => v === undefined || ISO_DATE_RE.test(v), {
    message: "Date must be in YYYY-MM-DD format.",
  });

const optionalNote = (maxLen: number, label: string) =>
  z
    .string({ error: `${label} must be text.` })
    .max(maxLen * 2, `${label} is too long.`)
    .nullish()
    .transform((v) => normalizeMultiLine(v ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be ${maxLen} characters or fewer.`))
    .transform((v) => (v === "" ? undefined : v))
    .optional();

const positiveInr = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a whole INR amount.` })
    .int(`${label} must be a whole INR amount.`)
    .min(1, `${label} must be at least ₹1.`)
    .max(MAX_INR_AMOUNT, `${label} exceeds maximum allowed limit.`);

const paidAtSchema = z
  .string({ error: "Payment date is required." })
  .trim()
  .refine((v) => ISO_DATE_RE.test(v) || !Number.isNaN(Date.parse(v)), {
    message: "Enter a valid payment date.",
  })
  .transform((v) => {
    if (ISO_DATE_RE.test(v)) return new Date(`${v}T12:00:00+05:30`);
    return new Date(v);
  });

const idempotencyKeySchema = z
  .string({ error: "Idempotency key is required." })
  .trim()
  .min(8, "Invalid idempotency key.")
  .max(64, "Invalid idempotency key.")
  .regex(/^[A-Za-z0-9_:-]+$/, "Invalid idempotency key.");

export const parseFinanceId = (id: string, label = "ID"): string => {
  const res = z.string().uuid(`Invalid ${label}.`).safeParse(id);
  if (!res.success) throw validationError({ id: `Invalid ${label}.` });
  return res.data;
};

export function parseFinanceOverviewQuery(searchParams: URLSearchParams) {
  const schema = z
    .object({
      from: optionalIsoDate,
      to: optionalIsoDate,
    })
    .superRefine((v, ctx) => {
      if (v.from && v.to && v.to < v.from) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: "End date cannot be earlier than start date.",
        });
      }
    });

  const res = schema.safeParse({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const establishReceivableSchema = z.strictObject({
  establishedReceivableInr: positiveInr("Established receivable"),
  notes: optionalNote(500, "Notes"),
});

export function parseEstablishReceivable(raw: unknown) {
  const res = establishReceivableSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createReceiptSchema = z.strictObject({
  amountInr: positiveInr("Receipt amount"),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS, { error: "Select a valid payment method." }),
  referenceCode: optionalNote(100, "Reference code"),
  paidAt: paidAtSchema,
  notes: optionalNote(500, "Notes"),
  idempotencyKey: idempotencyKeySchema,
});

export function parseCreateReceipt(raw: unknown): {
  amountInr: number;
  paymentMethod: FinancePaymentMethodValue;
  referenceCode?: string;
  paidAt: Date;
  notes?: string;
  idempotencyKey: string;
} {
  const res = createReceiptSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const reversalSchema = z.strictObject({
  reason: z
    .string({ error: "Reversal reason is required." })
    .transform((v) => normalizeMultiLine(v))
    .pipe(
      z
        .string()
        .min(3, "Reversal reason must be at least 3 characters.")
        .max(500, "Reversal reason must be 500 characters or fewer."),
    ),
});

export function parseReversalInput(raw: unknown) {
  const res = reversalSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createStaffObligationSchema = z.strictObject({
  staffProfileId: z.string().uuid("Select a valid staff profile."),
  bookingId: z.string().uuid("Invalid booking ID.").nullish().transform((v) => v ?? null),
  amountInr: positiveInr("Obligation amount"),
  description: z
    .string({ error: "Description is required." })
    .transform((v) => normalizeMultiLine(v))
    .pipe(z.string().min(2, "Description is required.").max(500, "Description is too long.")),
  dueDate: optionalIsoDate.transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null)),
});

export function parseCreateStaffObligation(raw: unknown) {
  const res = createStaffObligationSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createStaffPaymentSchema = z.strictObject({
  obligationId: z.string().uuid("Select a valid payment obligation."),
  amountInr: positiveInr("Payment amount"),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS, { error: "Select a valid payment method." }),
  referenceCode: optionalNote(100, "Reference code"),
  paidAt: paidAtSchema,
  notes: optionalNote(500, "Notes"),
  idempotencyKey: idempotencyKeySchema,
});

export function parseCreateStaffPayment(raw: unknown) {
  const res = createStaffPaymentSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createCommissionSettingSchema = z.strictObject({
  percentage: z.coerce
    .number({ error: "Enter a valid commission percentage." })
    .refine((v) => Number.isFinite(v) && v > 0 && v <= 100, {
      message: "Commission percentage must be greater than 0 and at most 100%.",
    })
    .transform((v) => Math.round(v * 100) / 100),
  notes: optionalNote(500, "Notes"),
});

export function parseCreateCommissionSetting(raw: unknown) {
  const res = createCommissionSettingSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createCommissionRecordSchema = z.strictObject({
  staffProfileId: z.string().uuid("Select a valid staff profile."),
  bookingId: z.string().uuid("Invalid booking ID.").nullish().transform((v) => v ?? null),
  earningBasisInr: positiveInr("Verified earning basis"),
  notes: optionalNote(500, "Notes"),
});

export function parseCreateCommissionRecord(raw: unknown) {
  const res = createCommissionRecordSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

const createCommissionPaymentSchema = z.strictObject({
  commissionRecordId: z.string().uuid("Select a valid commission record."),
  amountInr: positiveInr("Commission payment amount"),
  paymentMethod: z.enum(FINANCE_PAYMENT_METHODS, { error: "Select a valid payment method." }),
  referenceCode: optionalNote(100, "Reference code"),
  paidAt: paidAtSchema,
  notes: optionalNote(500, "Notes"),
  idempotencyKey: idempotencyKeySchema,
});

export function parseCreateCommissionPayment(raw: unknown) {
  const res = createCommissionPaymentSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export interface AdminReportQuery {
  type: AdminReportType;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
  format: "json" | "csv";
}

export function parseAdminReportQuery(searchParams: URLSearchParams): AdminReportQuery {
  const schema = z
    .object({
      type: z.enum(ADMIN_REPORT_TYPES).default("receipts"),
      from: optionalIsoDate,
      to: optionalIsoDate,
      page: z.coerce.number().int().min(1).max(10_000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(25),
      format: z.enum(["json", "csv"]).default("json"),
    })
    .superRefine((v, ctx) => {
      if (v.from && v.to && v.to < v.from) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: "End date cannot be earlier than start date.",
        });
      }
    });

  const res = schema.safeParse({
    type: searchParams.get("type") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
    format: searchParams.get("format") ?? undefined,
  });
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
