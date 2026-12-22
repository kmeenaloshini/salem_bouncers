import { describe, expect, it } from "vitest";
import {
  buildQuotationWhatsAppMessage,
  buildQuotationWhatsAppUrl,
  formatWhatsAppPhone,
} from "@/lib/whatsapp-quotation";
import type { AdminBookingDetail } from "@/types/booking-api";

const BASE_BOOKING: AdminBookingDetail = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  referenceNumber: "SB-BKG-20261214-0007",
  bookingModel: "CONSULTANCY",
  status: "PENDING",
  statusUpdatedAt: "2026-12-14T10:00:00.000Z",
  submittedAt: "2026-12-14T10:00:00.000Z",
  fullName: "Karthik Raja",
  countryIso: "IN",
  countryCallingCode: "+91",
  mobileNumber: "9876543210",
  normalizedPhone: "+919876543210",
  email: "karthik@example.com",
  eventType: "Corporate Gala",
  eventDate: "2026-12-28",
  endDate: "2026-12-29",
  startTime: "18:30",
  durationLabel: "8 hours",
  venue: "Salem Grand Hall",
  staffCount: 4,
  notes: "VIP entrance",
  quotedAmountInr: 24000,
  quotationNotes: "Includes 4 uniformed bouncers and shift allowance.",
  quotationSnapshot: null,
  notificationStatus: "SENT",
  notificationAttempts: 1,
  notificationLastAttemptAt: "2026-12-14T10:00:05.000Z",
  notificationNextAttemptAt: null,
  notificationSentAt: "2026-12-14T10:00:06.000Z",
  notificationLastError: null,
  services: [
    { id: "s1", serviceNameSnapshot: "VIP Protection" },
    { id: "s2", serviceNameSnapshot: "Crowd Control" },
  ],
  staffSelections: [
    { id: "st1", staffNameSnapshot: "Vikram S", consultancyPriceSnapshot: 5500 },
  ],
  packageSelections: [],
  statusHistory: [],
};

describe("whatsapp quotation builder", () => {
  it("formats normalized E.164 phone numbers for wa.me links", () => {
    expect(formatWhatsAppPhone("+919876543210")).toBe("919876543210");
    expect(formatWhatsAppPhone("invalid")).toBeNull();
  });

  it("includes all required booking and quotation details in Consultancy message", () => {
    const msg = buildQuotationWhatsAppMessage(BASE_BOOKING);
    expect(msg).toContain("Karthik Raja");
    expect(msg).toContain("SB-BKG-20261214-0007");
    expect(msg).toContain("Corporate Gala");
    expect(msg).toContain("2026-12-28 to 2026-12-29");
    expect(msg).toContain("18:30 (8 hours)");
    expect(msg).toContain("Salem Grand Hall");
    expect(msg).toContain("VIP Protection, Crowd Control");
    expect(msg).toContain("Vikram S");
    expect(msg).toContain("₹24,000");
    expect(msg).toContain("Includes 4 uniformed bouncers and shift allowance.");
  });

  it("includes selected package details for Package bookings and builds valid wa.me URL", () => {
    const pkgBooking: AdminBookingDetail = {
      ...BASE_BOOKING,
      bookingModel: "PACKAGE",
      endDate: null,
      staffSelections: [],
      packageSelections: [
        { id: "p1", packageNameSnapshot: "Gold Wedding Guard", quantity: 2, unitPriceInrSnapshot: 15000 },
      ],
    };

    const url = buildQuotationWhatsAppUrl(pkgBooking, {
      quotedAmountInr: 30000,
      quotationNotes: "50% advance to confirm.",
    });

    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    const decoded = decodeURIComponent(url.split("?text=")[1]);
    expect(decoded).toContain("Gold Wedding Guard × 2 (₹15,000)");
    expect(decoded).toContain("₹30,000");
    expect(decoded).toContain("50% advance to confirm.");
  });

  it("throws when quotation amount is missing or non-positive", () => {
    expect(() =>
      buildQuotationWhatsAppUrl({ ...BASE_BOOKING, quotedAmountInr: null }),
    ).toThrow(/quotation amount/i);
  });

  it("formats existing-package quotation snapshots cleanly", () => {
    const msg = buildQuotationWhatsAppMessage({
      ...BASE_BOOKING,
      bookingModel: "PACKAGE",
      quotationSnapshot: {
        mode: "EXISTING_PACKAGE",
        packageId: "550e8400-e29b-41d4-a716-446655440099",
        packageCode: "GOLD-6H",
        packageName: "Gold Event Security",
        serviceDetails: "VIP Protection, Crowd Control",
        staffDetails: "4 included staff",
        includedStaffCount: 4,
        durationLabel: "6 hours",
        quotedAmountInr: 22000,
        conditions: "Uniformed bouncers; 50% advance.",
      },
    });
    expect(msg).toContain("Selected Package: Gold Event Security (GOLD-6H)");
    expect(msg).toContain("Services: VIP Protection, Crowd Control");
    expect(msg).toContain("Staff Details: 4 included staff");
    expect(msg).toContain("18:30 (6 hours)");
    expect(msg).toContain("₹22,000");
    expect(msg).toContain("Uniformed bouncers; 50% advance.");
  });

  it("formats custom quotation snapshots cleanly without private financial terms", () => {
    const msg = buildQuotationWhatsAppMessage({
      ...BASE_BOOKING,
      bookingModel: "PACKAGE",
      quotationSnapshot: {
        mode: "CUSTOM",
        serviceDetails: "Stage Perimeter + VIP Escort",
        staffDetails: "6 senior bouncers",
        includedStaffCount: 6,
        durationLabel: "10 hours",
        quotedAmountInr: 36000,
        conditions: "Meals provided by client.",
      },
    });
    expect(msg).toContain("Services: Stage Perimeter + VIP Escort");
    expect(msg).toContain("Staff Details: 6 senior bouncers");
    expect(msg).toContain("18:30 (10 hours)");
    expect(msg).toContain("₹36,000");
    expect(msg).toContain("Meals provided by client.");
    expect(msg.toLowerCase()).not.toContain("commission");
    expect(msg.toLowerCase()).not.toContain("salary");
  });
});
