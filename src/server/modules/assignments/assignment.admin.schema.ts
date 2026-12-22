import { z } from "zod";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

const optionalNote = (maxLen: number, label: string) =>
  z
    .string({ error: `${label} must be text.` })
    .max(maxLen * 2, `${label} is too long.`)
    .nullish()
    .transform((v) => normalizeMultiLine(v ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be ${maxLen} characters or fewer.`))
    .transform((v) => (v === "" ? undefined : v))
    .optional();

const assignStaffSchema = z.strictObject(
  {
    staffIds: z
      .array(z.string().uuid("Select valid staff profiles."))
      .min(1, "Select at least one staff member to assign.")
      .max(50, "Too many staff members selected."),
    notes: optionalNote(500, "Assignment notes"),
    markStaffAssigned: z.boolean().optional().default(false),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

const replaceStaffSchema = z.strictObject(
  {
    assignmentId: z.string().uuid("Invalid assignment ID."),
    replacementStaffId: z.string().uuid("Select a valid replacement staff member."),
    reason: optionalNote(500, "Replacement reason"),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

export type AdminAssignStaffInput = z.infer<typeof assignStaffSchema>;
export type AdminReplaceStaffInput = z.infer<typeof replaceStaffSchema>;

export function parseAdminAssignStaff(raw: unknown): AdminAssignStaffInput {
  const res = assignStaffSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminReplaceStaff(raw: unknown): AdminReplaceStaffInput {
  const res = replaceStaffSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}
