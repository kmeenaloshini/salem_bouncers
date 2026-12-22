import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/max";

/**
 * Mobile-number validation against the country selected by the visitor, using Google's
 * libphonenumber metadata (full "max" metadata, so number types can be checked).
 */

const SUPPORTED_COUNTRIES = new Set<string>(getCountries());

export function isSupportedCountry(iso: string): iso is CountryCode {
  return SUPPORTED_COUNTRIES.has(iso);
}

/** Number types that cannot be reached by call/SMS/WhatsApp as a normal customer mobile. */
const REJECTED_TYPES = new Set([
  "FIXED_LINE",
  "TOLL_FREE",
  "PREMIUM_RATE",
  "SHARED_COST",
  "PAGER",
  "UAN",
  "VOICEMAIL",
]);

export interface ParsedPhone {
  countryIso: string;
  /** e.g. "+91" */
  callingCode: string;
  /** National significant number, digits only, e.g. "9876543210" */
  nationalNumber: string;
  /** E.164, e.g. "+919876543210" */
  e164: string;
  /** e.g. "+91 98765 43210" */
  international: string;
}

export type PhoneParseResult =
  | { ok: true; value: ParsedPhone }
  | { ok: false; reason: "unsupported_country" | "invalid" | "country_mismatch" | "not_mobile" };

export function parseMobileNumber(input: string, countryIso: string): PhoneParseResult {
  if (!isSupportedCountry(countryIso)) return { ok: false, reason: "unsupported_country" };

  let parsed;
  try {
    parsed = parsePhoneNumberFromString(input, { defaultCountry: countryIso, extract: false });
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (!parsed || !parsed.isValid()) return { ok: false, reason: "invalid" };

  // The number must belong to the calling code AND country the visitor selected
  // (e.g. a "+44..." under India, or a Canadian "+1 416..." under US, is rejected).
  if (parsed.countryCallingCode !== getCountryCallingCode(countryIso)) {
    return { ok: false, reason: "country_mismatch" };
  }

  const possibleCountries = parsed.getPossibleCountries();
  if (possibleCountries.length > 0 && !possibleCountries.includes(countryIso)) {
    return { ok: false, reason: "country_mismatch" };
  }

  const type = parsed.getType();
  if (type && REJECTED_TYPES.has(type)) return { ok: false, reason: "not_mobile" };

  return {
    ok: true,
    value: {
      countryIso,
      callingCode: `+${parsed.countryCallingCode}`,
      nationalNumber: parsed.nationalNumber,
      e164: parsed.number,
      international: parsed.formatInternational(),
    },
  };
}

export const PHONE_ERROR_MESSAGES: Record<Exclude<PhoneParseResult, { ok: true }>["reason"], string> = {
  unsupported_country: "Select a valid country.",
  invalid: "Enter a valid mobile number for the selected country.",
  country_mismatch: "The number does not match the selected country code.",
  not_mobile: "Enter a mobile number (landline and special-rate numbers are not accepted).",
};
