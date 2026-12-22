import { describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { isHoneypotTriggered, parseEnquiryInput } from "@/server/modules/enquiries/enquiry.schema";

const valid = {
  fullName: "  Arun   Kumar ",
  countryIso: "IN",
  mobileNumber: "98765 43210",
  consent: true,
};

function fieldErrorsOf(body: unknown): Record<string, string> {
  try {
    parseEnquiryInput(body);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    return (error as AppError).fieldErrors ?? {};
  }
  throw new Error("expected validation to fail");
}

describe("parseEnquiryInput", () => {
  it("accepts a minimal valid enquiry and normalises values", () => {
    const parsed = parseEnquiryInput(valid);
    expect(parsed.fullName).toBe("Arun Kumar");
    expect(parsed.phone.e164).toBe("+919876543210");
    expect(parsed.email).toBeUndefined();
    expect(parsed.message).toBeUndefined();
  });

  it("lowercases the email and trims the message", () => {
    const parsed = parseEnquiryInput({ ...valid, email: " Arun@Example.COM ", message: "  Need 4 bouncers \r\n " });
    expect(parsed.email).toBe("arun@example.com");
    expect(parsed.message).toBe("Need 4 bouncers");
  });

  it("treats empty optional fields as missing", () => {
    const parsed = parseEnquiryInput({ ...valid, email: "", message: "" });
    expect(parsed.email).toBeUndefined();
    expect(parsed.message).toBeUndefined();
  });

  it("requires consent to be exactly true", () => {
    expect(fieldErrorsOf({ ...valid, consent: false }).consent).toBeDefined();
    expect(fieldErrorsOf({ ...valid, consent: "true" }).consent).toBeDefined();
    const { consent: _omit, ...withoutConsent } = valid;
    expect(fieldErrorsOf(withoutConsent).consent).toBeDefined();
  });

  it("requires name and mobile number", () => {
    expect(fieldErrorsOf({ ...valid, fullName: "" }).fullName).toBeDefined();
    expect(fieldErrorsOf({ ...valid, mobileNumber: "" }).mobileNumber).toBeDefined();
  });

  it("rejects invalid phone for the selected country", () => {
    expect(fieldErrorsOf({ ...valid, mobileNumber: "12345" }).mobileNumber).toBeDefined();
  });

  it("rejects bad email and over-long fields", () => {
    expect(fieldErrorsOf({ ...valid, email: "not-an-email" }).email).toBeDefined();
    expect(fieldErrorsOf({ ...valid, message: "x".repeat(2001) }).message).toBeDefined();
    expect(fieldErrorsOf({ ...valid, fullName: "A".repeat(101) }).fullName).toBeDefined();
  });

  it("rejects names with markup characters", () => {
    expect(fieldErrorsOf({ ...valid, fullName: "<script>alert(1)</script>" }).fullName).toBeDefined();
  });

  it("accepts non-Latin names", () => {
    expect(parseEnquiryInput({ ...valid, fullName: "அருண் குமார்" }).fullName).toBe("அருண் குமார்");
  });

  it("rejects unknown fields and non-object bodies", () => {
    expect(Object.keys(fieldErrorsOf({ ...valid, eventType: "wedding" })).length).toBeGreaterThan(0);
    expect(fieldErrorsOf("hello")._form).toBeDefined();
    expect(fieldErrorsOf(null)._form).toBeDefined();
  });
});

describe("isHoneypotTriggered", () => {
  it("detects a filled honeypot only", () => {
    expect(isHoneypotTriggered({ website: "http://spam.example" })).toBe(true);
    expect(isHoneypotTriggered({ website: "   " })).toBe(false);
    expect(isHoneypotTriggered({})).toBe(false);
    expect(isHoneypotTriggered(null)).toBe(false);
  });
});
