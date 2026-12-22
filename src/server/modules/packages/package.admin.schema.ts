import { z } from "zod";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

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

const optionalTrimmed = (maxLen: number, label: string) =>
  z
    .string({ error: `${label} must be text.` })
    .max(maxLen * 2, `${label} is too long.`)
    .nullish()
    .transform((v) => normalizeMultiLine(v ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be ${maxLen} characters or fewer.`))
    .transform((v) => (v === "" ? null : v))
    .optional();

const packageInputObject = z.strictObject(
  {
    name: requiredTrimmed(2, 100, "Package name"),
    code: z
      .string({ error: "Package code is required." })
      .trim()
      .min(2, "Package code must be at least 2 characters.")
      .max(64, "Package code must be 64 characters or fewer.")
      .regex(/^[A-Za-z0-9_-]+$/, "Package code may only use letters, numbers, hyphens, and underscores.")
      .transform((v) => v.toUpperCase()),
    description: requiredTrimmed(2, 500, "Description"),
    priceInr: z.coerce
      .number({ error: "Enter a valid package price." })
      .int("Package price must be a whole rupee amount.")
      .min(1, "Package price must be at least ₹1.")
      .max(100_000_000, "Package price is too large."),
    includedStaffCount: z.coerce
      .number({ error: "Included staff count is required." })
      .int("Staff count must be a whole number.")
      .min(1, "Included staff count must be at least 1.")
      .max(500, "Included staff count is too large."),
    durationLabel: requiredTrimmed(2, 100, "Duration"),
    conditions: optionalTrimmed(500, "Conditions"),
    isActive: z.boolean().optional().default(true),
    sortOrder: z.coerce.number().int().min(0).max(10_000).optional().default(0),
    serviceIds: z
      .array(z.string().uuid("Invalid service ID."))
      .min(1, "Select at least one included service.")
      .max(20),
    staffIds: z.array(z.string().uuid("Invalid staff ID.")).max(50).optional().default([]),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
).superRefine((data, ctx) => {
  if (new Set(data.staffIds).size !== data.staffIds.length) {
    ctx.addIssue({
      code: "custom",
      path: ["staffIds"],
      message: "Duplicate staff selections are not allowed.",
    });
    return;
  }
  if (data.isActive && data.staffIds.length !== data.includedStaffCount) {
    ctx.addIssue({
      code: "custom",
      path: ["staffIds"],
      message: `Select exactly ${data.includedStaffCount} bouncer(s) to match the configured staff count before publishing.`,
    });
  }
});

const packagePatchSchema = z.union([
  z.strictObject({ isActive: z.boolean() }),
  packageInputObject,
]);

export type AdminPackageCreateInput = z.infer<typeof packageInputObject>;
export type AdminPackagePatchInput = z.infer<typeof packagePatchSchema>;

export function parseAdminPackageId(id: string): string {
  const res = z.string().uuid("Invalid package ID.").safeParse(id);
  if (!res.success) throw validationError({ id: "Invalid package ID." });
  return res.data;
}

export function parseAdminPackageCreate(raw: unknown): AdminPackageCreateInput {
  const res = packageInputObject.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminPackagePatch(raw: unknown): AdminPackagePatchInput {
  const res = packagePatchSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
