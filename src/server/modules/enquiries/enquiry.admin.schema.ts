import { z } from "zod";
import { ENQUIRY_STATUSES, type EnquiryStatusValue } from "@/lib/enquiry-constants";
import { validationError } from "@/server/lib/errors";
import { zodIssuesToFieldErrors } from "./enquiry.schema";

export interface AdminEnquiryListQuery {
  q?: string;
  status?: EnquiryStatusValue;
  page: number;
  pageSize: number;
}

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const statusFilterSchema = z.preprocess((value) => {
  const cleaned = emptyToUndefined(value);
  if (typeof cleaned === "string" && cleaned.toUpperCase() === "ALL") return undefined;
  return typeof cleaned === "string" ? cleaned.toUpperCase() : cleaned;
}, z.enum(ENQUIRY_STATUSES).optional());

const listQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().max(100, "Search query is too long.").optional()),
  status: statusFilterSchema,
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).default(1)),
  pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(20)),
});

const enquiryIdSchema = z.string().uuid("Invalid enquiry ID.");

const statusUpdateSchema = z.strictObject(
  {
    status: z.enum(ENQUIRY_STATUSES, {
      error: "Select a valid enquiry status.",
    }),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

export function parseAdminEnquiryListQuery(searchParams: URLSearchParams): AdminEnquiryListQuery {
  const result = listQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

export function parseAdminEnquiryId(id: string): string {
  const result = enquiryIdSchema.safeParse(id);
  if (!result.success) throw validationError({ id: "Invalid enquiry ID." });
  return result.data;
}

export function parseAdminEnquiryStatusUpdate(raw: unknown): { status: EnquiryStatusValue } {
  const result = statusUpdateSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}
