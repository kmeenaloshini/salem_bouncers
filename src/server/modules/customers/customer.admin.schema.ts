import { z } from "zod";
import { BOOKING_STATUSES, type BookingStatusValue } from "@/lib/booking-constants";
import { validationError } from "@/server/lib/errors";
import { zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const E164_RE = /^\+\d{7,15}$/;

export function encodeCustomerId(normalizedPhone: string): string {
  return Buffer.from(normalizedPhone, "utf8").toString("base64url");
}

export function decodeCustomerId(id: string): string {
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
    throw validationError({ id: "Invalid customer identifier." });
  }
  const decoded = Buffer.from(id, "base64url").toString("utf8");
  if (!E164_RE.test(decoded)) {
    throw validationError({ id: "Invalid customer identifier." });
  }
  return decoded;
}

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const statusFilter = z.preprocess((value) => {
  const cleaned = emptyToUndefined(value);
  if (typeof cleaned === "string" && cleaned.toUpperCase() === "ALL") return undefined;
  return typeof cleaned === "string" ? cleaned.toUpperCase() : cleaned;
}, z.enum(BOOKING_STATUSES).optional());

const listQuerySchema = z
  .object({
    q: z.preprocess(emptyToUndefined, z.string().max(100, "Search query is too long.").optional()),
    status: statusFilter,
    from: z.preprocess(
      emptyToUndefined,
      z.string().regex(ISO_DATE_RE, "From date must be YYYY-MM-DD.").optional(),
    ),
    to: z.preprocess(
      emptyToUndefined,
      z.string().regex(ISO_DATE_RE, "To date must be YYYY-MM-DD.").optional(),
    ),
    sortBy: z.preprocess(
      emptyToUndefined,
      z.enum(["latestActivity", "bookingCount"]).default("latestActivity"),
    ),
    sortOrder: z.preprocess(emptyToUndefined, z.enum(["asc", "desc"]).default("desc")),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).default(1)),
    pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(20)),
  })
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.to < val.from) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "End date cannot be earlier than start date.",
      });
    }
  });

export interface AdminCustomerListQuery {
  q?: string;
  status?: BookingStatusValue;
  from?: string;
  to?: string;
  sortBy: "latestActivity" | "bookingCount";
  sortOrder: "asc" | "desc";
  page: number;
  pageSize: number;
}

export function parseAdminCustomerListQuery(searchParams: URLSearchParams): AdminCustomerListQuery {
  const res = listQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    sortBy: searchParams.get("sortBy") ?? undefined,
    sortOrder: searchParams.get("sortOrder") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
