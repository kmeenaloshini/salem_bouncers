import { CONTACT } from "@/data/mock";

/**
 * Business phone used by the "Call Us" card.
 * Set NEXT_PUBLIC_BUSINESS_PHONE (e.g. "+91 98765 43210"); it falls back to the value in
 * src/data/mock.ts. Next.js inlines NEXT_PUBLIC_* values at build time.
 */
const configuredPhone =
  process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || CONTACT.phone?.trim() || "";

/** Returns a dialable tel: URI, or null for empty / placeholder numbers (e.g. +91 00000 00000). */
export function toTelHref(phone: string): string | null {
  const hasPlus = phone.trim().startsWith("+");
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || /^(?:91)?0+$/.test(digits)) return null;
  return `tel:${hasPlus ? "+" : ""}${digits}`;
}

export const BUSINESS_PHONE_TEL = toTelHref(configuredPhone);
export const BUSINESS_PHONE_DISPLAY = BUSINESS_PHONE_TEL ? configuredPhone : "";
export const BUSINESS_WHATSAPP_URL = BUSINESS_PHONE_TEL
  ? `https://wa.me/${configuredPhone.replace(/\D/g, "")}`
  : null;