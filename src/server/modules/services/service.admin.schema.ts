import { z } from "zod";
import { validationError } from "@/server/lib/errors";
import { zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

const normalizeWhitespace = (value: string) => value.trim().replace(/\s+/g, " ");

const requiredTrimmed = (minLen: number, maxLen: number, label: string) =>
  z
    .string({ error: `${label} is required.` })
    .transform((v) => normalizeWhitespace(v))
    .pipe(
      z
        .string()
        .min(minLen, `${label} must be at least ${minLen} characters.`)
        .max(maxLen, `${label} must be ${maxLen} characters or fewer.`),
    );

const serviceSlugSchema = z
  .string({ error: "Service slug is required." })
  .trim()
  .toLowerCase()
  .min(2, "Service slug must be at least 2 characters.")
  .max(64, "Service slug must be 64 characters or fewer.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Service slug may only use lowercase letters, numbers, and hyphens.",
  );

const serviceBaseFields = {
  name: requiredTrimmed(2, 100, "Service name"),
  icon: requiredTrimmed(1, 16, "Icon"),
  description: requiredTrimmed(2, 500, "Description"),
  sortOrder: z.coerce
    .number({ error: "Sort order must be a number." })
    .int("Sort order must be a whole number.")
    .min(0, "Sort order cannot be negative.")
    .max(10_000, "Sort order cannot exceed 10,000.")
    .optional()
    .default(0),
  isActive: z.boolean().optional().default(true),
};

const strictOptions = {
  error: (issue: { code?: string }) =>
    issue.code === "unrecognized_keys"
      ? "Unexpected field in request."
      : "Request body must be a JSON object.",
};

const serviceCreateSchema = z.strictObject(
  {
    ...serviceBaseFields,
    slug: serviceSlugSchema,
  },
  strictOptions,
);

const serviceUpdateObject = z.strictObject(serviceBaseFields, strictOptions);

const servicePatchSchema = z.union([
  z.strictObject({ isActive: z.boolean() }, strictOptions),
  serviceUpdateObject,
]);

export type AdminServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type AdminServiceUpdateInput = z.infer<typeof serviceUpdateObject>;
export type AdminServicePatchInput = z.infer<typeof servicePatchSchema>;

export function parseAdminServiceId(id: string): string {
  const res = z.string().uuid("Invalid service ID.").safeParse(id);
  if (!res.success) throw validationError({ id: "Invalid service ID." });
  return res.data;
}

export function parseAdminServiceCreate(raw: unknown): AdminServiceCreateInput {
  const res = serviceCreateSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminServicePatch(raw: unknown): AdminServicePatchInput {
  const res = servicePatchSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
