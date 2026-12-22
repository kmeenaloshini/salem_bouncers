import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  type CountryCode,
} from "libphonenumber-js/min";
import { DEFAULT_COUNTRY_ISO } from "@/lib/enquiry-constants";

export interface CountryOption {
  iso: string;
  name: string;
  dialCode: string;
}

export const DEFAULT_COUNTRY: CountryOption = {
  iso: DEFAULT_COUNTRY_ISO,
  name: "India",
  dialCode: "+91",
};

/** All supported countries, India first, then alphabetical by (localised) name. */
export function getCountryOptions(locale = "en"): CountryOption[] {
  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    displayNames = null;
  }

  const options = getCountries().map((iso) => ({
    iso,
    name: displayNames?.of(iso) ?? iso,
    dialCode: `+${getCountryCallingCode(iso)}`,
  }));

  options.sort((a, b) => {
    if (a.iso === DEFAULT_COUNTRY_ISO) return -1;
    if (b.iso === DEFAULT_COUNTRY_ISO) return 1;
    return a.name.localeCompare(b.name, locale);
  });
  return options;
}

/** Quick client-side check for friendly feedback. The server remains the authority. */
export function isPlausibleNumber(input: string, countryIso: string): boolean {
  try {
    return isValidPhoneNumber(input, countryIso as CountryCode);
  } catch {
    return false;
  }
}
