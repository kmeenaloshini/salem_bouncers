import { describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { parseBookingInput, parseBookingTrackInput, parseCatalogFilterQuery } from "@/server/modules/bookings/booking.schema";

const futureDate = "2099-12-20";
const futureEndDate = "2099-12-22";
const uuid1 = "11111111-1111-4111-8111-111111111111";
const uuid2 = "22222222-2222-4222-8222-222222222222";

const baseConsultancy = {
  fullName: "Arun Kumar",
  countryIso: "IN",
  mobileNumber: "98765 43210",
  email: "Arun@Example.com",
  bookingModel: "CONSULTANCY",
  eventType: "Wedding",
  eventDate: futureDate,
  startTime: "18:30",
  duration: "6 hours",
  venue: "Salem Convention Hall",
  staffCount: 4,
  serviceSlugs: ["wedding-events", "celebrity-vip-bouncers"],
  selectedStaffIds: [uuid1, uuid2],
};

function fieldErrorsOf(fn: () => unknown): Record<string, string> {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    return (err as AppError).fieldErrors ?? {};
  }
  throw new Error("expected validation error");
}

describe("parseBookingInput", () => {
  it("accepts Consultancy booking with multiple staff and multiple services", () => {
    const parsed = parseBookingInput(baseConsultancy);
    expect(parsed.email).toBe("arun@example.com");
    expect(parsed.phone.e164).toBe("+919876543210");
    expect(parsed.selectedStaffIds).toEqual([uuid1, uuid2]);
    expect(parsed.serviceSlugs).toEqual(["wedding-events", "celebrity-vip-bouncers"]);
  });

  it("trims email whitespace and rejects missing, blank, or invalid email addresses", () => {
    expect(parseBookingInput({ ...baseConsultancy, email: "  Arun@Example.com  " }).email).toBe("arun@example.com");
    expect(fieldErrorsOf(() => parseBookingInput({ ...baseConsultancy, email: undefined })).email).toBeTruthy();
    expect(fieldErrorsOf(() => parseBookingInput({ ...baseConsultancy, email: "   " })).email).toBeTruthy();
    expect(fieldErrorsOf(() => parseBookingInput({ ...baseConsultancy, email: "not-an-email" })).email).toBeTruthy();
  });

  it("accepts Consultancy booking without specific staff selection", () => {
    const parsed = parseBookingInput({ ...baseConsultancy, selectedStaffIds: [] });
    expect(parsed.selectedStaffIds).toEqual([]);
  });

  it("accepts Package booking with multiple packages and quantities", () => {
    const parsed = parseBookingInput({
      ...baseConsultancy,
      bookingModel: "PACKAGE",
      selectedStaffIds: [],
      selectedPackages: [
        { packageId: uuid1, quantity: 2 },
        { packageId: uuid2, quantity: 1 },
      ],
    });
    expect(parsed.selectedPackages).toHaveLength(2);
  });

  it("rejects invalid event details (past date, invalid endDate, missing endDate for multi-day, invalid staffCount)", () => {
    expect(fieldErrorsOf(() => parseBookingInput({ ...baseConsultancy, eventDate: "2020-01-01" })).eventDate).toBeDefined();
    expect(
      fieldErrorsOf(() =>
        parseBookingInput({ ...baseConsultancy, duration: "Multiple days" }),
      ).endDate,
    ).toBeDefined();
    expect(
      fieldErrorsOf(() =>
        parseBookingInput({
          ...baseConsultancy,
          duration: "Multiple days",
          eventDate: futureEndDate,
          endDate: futureDate,
        }),
      ).endDate,
    ).toBeDefined();
    expect(fieldErrorsOf(() => parseBookingInput({ ...baseConsultancy, staffCount: 0 })).staffCount).toBeDefined();
  });

  it("rejects cross-model selections and missing packages under PACKAGE", () => {
    expect(
      fieldErrorsOf(() =>
        parseBookingInput({
          ...baseConsultancy,
          bookingModel: "CONSULTANCY",
          selectedPackages: [{ packageId: uuid1, quantity: 1 }],
        }),
      ).selectedPackages,
    ).toBeDefined();

    expect(
      fieldErrorsOf(() =>
        parseBookingInput({
          ...baseConsultancy,
          bookingModel: "PACKAGE",
          selectedStaffIds: [],
          selectedPackages: [],
        }),
      ).selectedPackages,
    ).toBeDefined();

    expect(
      fieldErrorsOf(() => {
        const { selectedStaffIds: _omitted, ...withoutStaff } = baseConsultancy;
        return parseBookingInput({
          ...withoutStaff,
          bookingModel: "PACKAGE",
        });
      }).selectedPackages,
    ).toBeDefined();

    expect(
      fieldErrorsOf(() =>
        parseBookingInput({
          ...baseConsultancy,
          bookingModel: "PACKAGE",
          selectedStaffIds: [uuid1],
          selectedPackages: [{ packageId: uuid1, quantity: 1 }],
        }),
      ).selectedStaffIds,
    ).toBeDefined();
  });

  it("derives eventType from serviceSlugs when omitted and accepts service-derived eventType", () => {
    const { eventType: _omitted, ...withoutEventType } = baseConsultancy;
    const derived = parseBookingInput(withoutEventType);
    expect(derived.eventType).toBe("wedding-events, celebrity-vip-bouncers");

    const custom = parseBookingInput({
      ...withoutEventType,
      eventType: "Wedding Events, Celebrity & VIP Bouncers",
    });
    expect(custom.eventType).toBe("Wedding Events, Celebrity & VIP Bouncers");
  });
});

describe("parseCatalogFilterQuery", () => {
  it("parses servicesOnly and deduplicated serviceSlugs", () => {
    expect(parseCatalogFilterQuery(new URLSearchParams("servicesOnly=1"))).toEqual({
      servicesOnly: true,
    });
    expect(
      parseCatalogFilterQuery(
        new URLSearchParams("serviceSlugs=wedding-events,pso,wedding-events"),
      ),
    ).toEqual({
      serviceSlugs: ["wedding-events", "pso"],
    });
  });
});

describe("parseBookingTrackInput", () => {
  it("requires both booking reference and email", () => {
    expect(
      parseBookingTrackInput({ referenceNumber: "sb-bkg-001001", email: "Arun@Example.com" }),
    ).toEqual({
      referenceNumber: "SB-BKG-001001",
      email: "arun@example.com",
    });

    expect(fieldErrorsOf(() => parseBookingTrackInput({ email: "arun@example.com" })).referenceNumber).toBeDefined();
    expect(fieldErrorsOf(() => parseBookingTrackInput({ referenceNumber: "SB-BKG-001001" })).email).toBeDefined();
  });
});
