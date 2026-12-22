import { describe, expect, it } from "vitest";
import { parseMobileNumber } from "@/server/lib/phone";

describe("parseMobileNumber", () => {
  it("accepts an Indian mobile number and normalises it to E.164", () => {
    const result = parseMobileNumber("98765 43210", "IN");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.e164).toBe("+919876543210");
      expect(result.value.callingCode).toBe("+91");
      expect(result.value.nationalNumber).toBe("9876543210");
    }
  });

  it("accepts a number typed with the matching country code", () => {
    const result = parseMobileNumber("+91 98765 43210", "IN");
    expect(result.ok && result.value.e164).toBe("+919876543210");
  });

  it("rejects an invalid number for the selected country", () => {
    expect(parseMobileNumber("12345", "IN").ok).toBe(false);
  });

  it("rejects a number whose code does not match the selected country", () => {
    const result = parseMobileNumber("+44 7911 123456", "IN");
    expect(result.ok).toBe(false);
  });

  it("supports international numbers", () => {
    const result = parseMobileNumber("07712 345678", "GB");
    expect(result.ok && result.value.e164).toBe("+447712345678");
  });

  it("rejects an unsupported country", () => {
    const result = parseMobileNumber("9876543210", "ZZ");
    expect(result).toEqual({ ok: false, reason: "unsupported_country" });
  });

  it("rejects a number belonging to another country sharing the same calling code", () => {
    expect(parseMobileNumber("416 555 0100", "US")).toEqual({ ok: false, reason: "country_mismatch" });
    expect(parseMobileNumber("+1 416 555 0100", "US")).toEqual({ ok: false, reason: "country_mismatch" });
    expect(parseMobileNumber("+7 701 123 4567", "RU")).toEqual({ ok: false, reason: "country_mismatch" });
    expect(parseMobileNumber("+44 7797 123456", "GB")).toEqual({ ok: false, reason: "country_mismatch" });
  });

  it("accepts a valid number for the selected country in a shared calling-code region", () => {
    const us = parseMobileNumber("+1 212 555 0100", "US");
    expect(us.ok && us.value.countryIso).toBe("US");
    const ca = parseMobileNumber("+1 416 555 0100", "CA");
    expect(ca.ok && ca.value.countryIso).toBe("CA");
  });
});
