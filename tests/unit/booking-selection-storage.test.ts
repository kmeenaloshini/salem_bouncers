import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearBookingDraft,
  clearSelectedStaffIds,
  INITIAL_BOOKING_DRAFT,
  readBookingDraft,
  readSelectedStaffIds,
  writeBookingDraft,
  writeSelectedStaffIds,
} from "@/lib/booking-selection-storage";

const UUID1 = "11111111-1111-4111-8111-111111111111";
const UUID2 = "22222222-2222-4222-8222-222222222222";

describe("booking-selection-storage", () => {
  const store = new Map<string, string>();
  const originalWindow = globalThis.window;

  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        sessionStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  });

  it("persists, deduplicates, filters invalid UUIDs, and clears selected staff IDs", () => {
    writeSelectedStaffIds([UUID1, UUID2, UUID1, "not-a-uuid"]);
    expect(readSelectedStaffIds()).toEqual([UUID1, UUID2]);

    clearSelectedStaffIds();
    expect(readSelectedStaffIds()).toEqual([]);
  });

  it("ignores corrupted storage JSON safely", () => {
    store.set("salem-bouncers:consultancy-staff:v1", "{bad-json");
    expect(readSelectedStaffIds()).toEqual([]);
  });

  it("persists and restores complete booking draft across navigation and refresh", () => {
    writeBookingDraft({
      ...INITIAL_BOOKING_DRAFT,
      fullName: "Arjun Kumar",
      email: "arjun@example.com",
      countryIso: "IN",
      mobileNumber: "9876543210",
      eventType: "Wedding",
      eventDate: "2027-01-15",
      startTime: "18:00",
      duration: "Multiple days",
      endDate: "2027-01-17",
      staffCount: "4",
      venue: "Salem Trade Centre",
      bookingModel: "PACKAGE",
      selectedServices: ["wedding-events", "celebrity-vip-bouncers"],
      selectedStaffIds: [UUID1],
      packageQuantities: { [UUID2]: 2 },
      notes: "Formal black suits",
    });

    const restored = readBookingDraft();
    expect(restored).toEqual({
      ...INITIAL_BOOKING_DRAFT,
      fullName: "Arjun Kumar",
      email: "arjun@example.com",
      countryIso: "IN",
      mobileNumber: "9876543210",
      eventType: "Wedding",
      eventDate: "2027-01-15",
      startTime: "18:00",
      duration: "Multiple days",
      endDate: "2027-01-17",
      staffCount: "4",
      venue: "Salem Trade Centre",
      bookingModel: "PACKAGE",
      selectedServices: ["wedding-events", "celebrity-vip-bouncers"],
      selectedStaffIds: [UUID1],
      packageQuantities: { [UUID2]: 2 },
      notes: "Formal black suits",
    });
    expect(readSelectedStaffIds()).toEqual([UUID1]);

    clearBookingDraft();
    expect(readBookingDraft()).toEqual(INITIAL_BOOKING_DRAFT);
    expect(readSelectedStaffIds()).toEqual([]);
  });

  it("recovers gracefully from corrupted booking draft JSON", () => {
    store.set("salem-bouncers:booking-draft:v1", "{not-valid-json");
    expect(readBookingDraft()).toEqual(INITIAL_BOOKING_DRAFT);
  });
});
