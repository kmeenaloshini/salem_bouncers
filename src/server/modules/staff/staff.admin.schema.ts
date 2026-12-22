import { z } from "zod";
import { validationError } from "@/server/lib/errors";
import { normalizeMultiLine, zodIssuesToFieldErrors } from "@/server/modules/enquiries/enquiry.schema";

const normalizeWhitespace = (value: string) => value.trim().replace(/\s+/g, " ");

export const MAX_STAFF_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_STAFF_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const optionalTrimmed = (maxLen: number, label: string) =>
  z
    .string({ error: `${label} must be text.` })
    .max(maxLen * 2, `${label} is too long.`)
    .nullish()
    .transform((v) => normalizeMultiLine(v ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be ${maxLen} characters or fewer.`))
    .transform((v) => (v === "" ? null : v));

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

const nullableInt = (min: number, max: number, label: string) =>
  z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || (typeof val === "string" && val.trim() === "")) {
        return null;
      }
      return Number(val);
    })
    .refine((val) => val === null || (Number.isInteger(val) && val >= min && val <= max), {
      message: `${label} must be a whole number between ${min} and ${max}.`,
    });

const nullableCommission = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || (typeof val === "string" && val.trim() === "")) {
      return null;
    }
    return Number(val);
  })
  .refine((val) => val === null || (Number.isFinite(val) && val >= 0 && val <= 100), {
    message: "Commission override must be between 0 and 100%.",
  });

const staffInputObject = z.strictObject(
  {
    displayName: requiredTrimmed(2, 100, "Display name"),
    code: z
      .string({ error: "Staff code must be text." })
      .trim()
      .max(64, "Staff code must be 64 characters or fewer.")
      .regex(/^[A-Za-z0-9_-]+$/, "Staff code may only use letters, numbers, hyphens, and underscores.")
      .optional(),
    serviceCategory: requiredTrimmed(2, 100, "Service category"),
    gender: z.enum(["Male", "Female", "Other"], { error: "Select a valid gender." }),
    heightCm: z.coerce.number().int().min(120, "Height must be 120–240 cm.").max(240, "Height must be 120–240 cm."),
    weightKg: z.coerce.number().int().min(35, "Weight must be 35–200 kg.").max(200, "Weight must be 35–200 kg."),
    experienceYears: z.coerce.number().int().min(0, "Experience must be 0–60 years.").max(60, "Experience must be 0–60 years."),
    specialization: requiredTrimmed(2, 150, "Specialization"),
    languages: requiredTrimmed(2, 200, "Languages"),
    location: requiredTrimmed(2, 120, "Location"),
    description: optionalTrimmed(1000, "Description").optional(),
    consultancyPriceInr: nullableInt(1, 1_000_000, "Consultancy price").optional(),
    isAvailableForConsultancy: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
    internalSalaryInr: nullableInt(0, 10_000_000, "Internal salary").optional(),
    commissionPercentOverride: nullableCommission.optional(),
    serviceIds: z.array(z.string().uuid("Invalid service ID.")).max(20).optional().default([]),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "Unexpected field in request."
        : "Request body must be a JSON object.",
  },
);

const staffPatchSchema = z.union([
  z.strictObject({
    isActive: z.boolean(),
  }),
  staffInputObject,
]);

export type AdminStaffCreateInput = z.infer<typeof staffInputObject>;
export type AdminStaffPatchInput = z.infer<typeof staffPatchSchema>;

export function parseAdminStaffId(id: string): string {
  const res = z.string().uuid("Invalid staff profile ID.").safeParse(id);
  if (!res.success) throw validationError({ id: "Invalid staff profile ID." });
  return res.data;
}

export function parseAdminStaffCreate(raw: unknown): AdminStaffCreateInput {
  const res = staffInputObject.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

export function parseAdminStaffPatch(raw: unknown): AdminStaffPatchInput {
  const res = staffPatchSchema.safeParse(raw);
  if (!res.success) throw validationError(zodIssuesToFieldErrors(res.error));
  return res.data;
}

/**
 * Verifies image file magic bytes match JPEG, PNG, or WebP.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function parsePhotoSlot(raw: unknown): 1 | 2 {
  if (raw === null || raw === undefined || raw === "") return 1;
  const val = typeof raw === "string" ? raw.trim() : raw;
  if (val === "1" || val === 1) return 1;
  if (val === "2" || val === 2) return 2;
  throw validationError({ slot: "Photo slot must be 1 or 2." });
}

export async function validateUploadedStaffPhoto(
  file: File,
  field = "photo",
): Promise<{
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  data: Buffer;
  sizeBytes: number;
}> {
  if (!ALLOWED_STAFF_PHOTO_MIMES.has(file.type)) {
    throw validationError({ [field]: "Upload a JPEG, PNG, or WebP image." });
  }
  if (file.size <= 0 || file.size > MAX_STAFF_PHOTO_BYTES) {
    throw validationError({ [field]: "Photo must be between 1 byte and 2 MB." });
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime || detectedMime !== file.type) {
    throw validationError({ [field]: "File contents do not match a valid JPEG, PNG, or WebP image." });
  }

  return {
    mimeType: detectedMime,
    data: Buffer.from(bytes),
    sizeBytes: bytes.byteLength,
  };
}
