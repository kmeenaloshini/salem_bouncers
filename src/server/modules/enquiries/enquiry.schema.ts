import { z, type ZodError } from "zod";
import { ENQUIRY_LIMITS, HONEYPOT_FIELD } from "@/lib/enquiry-constants";
import { validationError } from "@/server/lib/errors";
import {
  isSupportedCountry,
  parseMobileNumber,
  PHONE_ERROR_MESSAGES,
  type ParsedPhone,
} from "@/server/lib/phone";

/* ------------------------------------------------------------------ */
/* Text normalisation                                                   */
/* ------------------------------------------------------------------ */

// Zero-width and bidirectional-override characters are used to disguise content.
const INVISIBLE_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;
const CONTROL_CHARS_EXCEPT_NEWLINE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;

export function normalizeSingleLine(value: string): string {
  return value
    .normalize("NFC")
    .replace(INVISIBLE_CHARS, "")
    .replace(CONTROL_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeMultiLine(value: string): string {
  return value
    .normalize("NFC")
    .replace(INVISIBLE_CHARS, "")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARS_EXCEPT_NEWLINE, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ------------------------------------------------------------------ */
/* Field schemas                                                        */
/* ------------------------------------------------------------------ */

// Letters (any script, e.g. Tamil), combining marks, spaces, dot, apostrophe, hyphen.
// Built from a string so older TS targets do not complain about \p{...}.
const NAME_PATTERN = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'’-]*$", "u");

const requiredText = (requiredMessage: string, invalidTypeMessage: string) =>
  z.string({
    error: (issue) => (issue.input === undefined ? requiredMessage : invalidTypeMessage),
  });

const optionalText = (invalidTypeMessage: string) => z.string({ error: invalidTypeMessage });

const fullNameSchema = requiredText("Full name is required.", "Full name must be text.")
  .max(ENQUIRY_LIMITS.fullNameMax * 3, "Full name is too long.")
  .transform(normalizeSingleLine)
  .pipe(
    z
      .string()
      .min(ENQUIRY_LIMITS.fullNameMin, `Full name must be at least ${ENQUIRY_LIMITS.fullNameMin} characters.`)
      .max(ENQUIRY_LIMITS.fullNameMax, `Full name must be ${ENQUIRY_LIMITS.fullNameMax} characters or fewer.`)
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
  .max(ENQUIRY_LIMITS.mobileInputMax, "Enter a valid mobile number.")
  .regex(/^[0-9+()\-.\s]+$/, "Mobile number may contain only digits, spaces and + ( ) - .");

const EMAIL_CHECK = z.string().email();

const optionalEmailSchema = optionalText("Email address must be text.")
  .max(500, "Email address is too long.")
  .nullish()
  .transform((value) => (value ?? "").trim().toLowerCase())
  .pipe(
    z
      .string()
      .max(ENQUIRY_LIMITS.emailMax, "Email address is too long.")
      .refine((value) => value === "" || EMAIL_CHECK.safeParse(value).success, "Enter a valid email address."),
  )
  .transform((value) => (value === "" ? undefined : value));

const optionalMessageSchema = optionalText("Message must be text.")
  .max(ENQUIRY_LIMITS.messageMax * 2, `Message must be ${ENQUIRY_LIMITS.messageMax} characters or fewer.`)
  .nullish()
  .transform((value) => normalizeMultiLine(value ?? ""))
  .pipe(
    z.string().max(ENQUIRY_LIMITS.messageMax, `Message must be ${ENQUIRY_LIMITS.messageMax} characters or fewer.`),
  )
  .transform((value) => (value === "" ? undefined : value));

const consentSchema = z.literal(true, {
  error: "You must give consent so we can contact you about your enquiry.",
});

/* ------------------------------------------------------------------ */
/* Whole payload                                                        */
/* ------------------------------------------------------------------ */

export interface ParsedEnquiryInput {
  fullName: string;
  email?: string;
  message?: string;
  phone: ParsedPhone;
}

const enquiryInputSchema = z
  .strictObject(
    {
      fullName: fullNameSchema,
      countryIso: countryIsoSchema,
      mobileNumber: mobileNumberSchema,
      email: optionalEmailSchema,
      message: optionalMessageSchema,
      consent: consentSchema,
      [HONEYPOT_FIELD]: z.string().max(200).optional(),
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? "Unexpected field in request."
          : "Request body must be a JSON object.",
    },
  )
  .transform((data, ctx): ParsedEnquiryInput => {
    const phone = parseMobileNumber(data.mobileNumber, data.countryIso);
    if (!phone.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mobileNumber"],
        message: PHONE_ERROR_MESSAGES[phone.reason],
      });
      return z.NEVER;
    }
    return {
      fullName: data.fullName,
      email: data.email,
      message: data.message,
      phone: phone.value,
    };
  });

export function zodIssuesToFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_form";
    if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/** Validate + normalise an untrusted request body. Throws a 422 AppError on failure. */
export function parseEnquiryInput(raw: unknown): ParsedEnquiryInput {
  const result = enquiryInputSchema.safeParse(raw);
  if (!result.success) throw validationError(zodIssuesToFieldErrors(result.error));
  return result.data;
}

/** True when the hidden honeypot field was filled in (a strong bot signal). */
export function isHoneypotTriggered(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const value = (raw as Record<string, unknown>)[HONEYPOT_FIELD];
  return typeof value === "string" && value.trim() !== "";
}
