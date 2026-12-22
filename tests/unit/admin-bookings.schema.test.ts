import { describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import {
  ALLOWED_BOOKING_TRANSITIONS,
  isValidBookingStatusTransition,
  parseAdminBookingId,
  parseAdminBookingListQuery,
  parseAdminBookingQuotationUpdate,
  parseAdminBookingStatusUpdate,
} from "@/server/modules/bookings/booking.admin.schema";

describe("admin booking schema & transitions", () => {
  describe("isValidBookingStatusTransition", () => {
    it("allows configured forward and review transitions", () => {
      for (const [from, allowed] of Object.entries(ALLOWED_BOOKING_TRANSITIONS)) {
        for (const to of allowed) {
          expect(isValidBookingStatusTransition(from as keyof typeof ALLOWED_BOOKING_TRANSITIONS, to)).toBe(true);
        }
      }
    });

    it("rejects terminal transitions from COMPLETED and CANCELLED", () => {
      expect(isValidBookingStatusTransition("COMPLETED", "CONFIRMED")).toBe(false);
      expect(isValidBookingStatusTransition("COMPLETED", "CANCELLED")).toBe(false);
      expect(isValidBookingStatusTransition("CANCELLED", "PENDING")).toBe(false);
      expect(isValidBookingStatusTransition("CANCELLED", "UNDER_REVIEW")).toBe(false);
    });

    it("rejects same-status and invalid backward transitions", () => {
      expect(isValidBookingStatusTransition("PENDING", "PENDING")).toBe(false);
      expect(isValidBookingStatusTransition("CONFIRMED", "PENDING")).toBe(false);
      expect(isValidBookingStatusTransition("PENDING", "COMPLETED")).toBe(false);
      expect(isValidBookingStatusTransition("PENDING", "STAFF_ASSIGNED")).toBe(false);
    });
  });

  describe("parseAdminBookingListQuery", () => {
    it("applies default page and pageSize when omitted", () => {
      const parsed = parseAdminBookingListQuery(new URLSearchParams());
      expect(parsed).toEqual({
        q: undefined,
        status: undefined,
        bookingModel: undefined,
        notificationStatus: undefined,
        page: 1,
        pageSize: 20,
      });
    });

    it("normalizes enum filters, treats ALL as undefined, and trims q", () => {
      const parsed = parseAdminBookingListQuery(
        new URLSearchParams({
          q: "  SB-1001  ",
          status: "under_review",
          bookingModel: "all",
          notificationStatus: "failed",
          page: "2",
          pageSize: "10",
        }),
      );

      expect(parsed).toEqual({
        q: "SB-1001",
        status: "UNDER_REVIEW",
        bookingModel: undefined,
        notificationStatus: "FAILED",
        page: 2,
        pageSize: 10,
      });
    });

    it("rejects invalid status or out-of-range pageSize", () => {
      expect(() =>
        parseAdminBookingListQuery(new URLSearchParams({ status: "INVALID_STATUS" })),
      ).toThrowError(AppError);
      expect(() =>
        parseAdminBookingListQuery(new URLSearchParams({ pageSize: "100" })),
      ).toThrowError(AppError);
    });
  });

  describe("parseAdminBookingId", () => {
    it("accepts valid UUIDs", () => {
      const id = "550e8400-e29b-41d4-a716-446655440000";
      expect(parseAdminBookingId(id)).toBe(id);
    });

    it("rejects non-UUID identifiers", () => {
      expect(() => parseAdminBookingId("not-a-uuid")).toThrowError(AppError);
    });
  });

  describe("parseAdminBookingStatusUpdate", () => {
    it("parses valid status and normalizes multi-line note", () => {
      const parsed = parseAdminBookingStatusUpdate({
        status: "CONFIRMED",
        note: "  Customer confirmed\r\nby phone  ",
      });

      expect(parsed).toEqual({
        status: "CONFIRMED",
        note: "Customer confirmed\nby phone",
      });
    });

    it("allows CANCELLED without requiring a note/reason", () => {
      const parsed = parseAdminBookingStatusUpdate({
        status: "CANCELLED",
      });
      expect(parsed).toEqual({
        status: "CANCELLED",
        note: undefined,
      });
    });

    it("rejects unknown fields due to strictObject", () => {
      expect(() =>
        parseAdminBookingStatusUpdate({
          status: "CONFIRMED",
          extraField: "unexpected",
        }),
      ).toThrowError(AppError);
    });

    it("rejects invalid status values", () => {
      expect(() =>
        parseAdminBookingStatusUpdate({
          status: "BOGUS",
        }),
      ).toThrowError(AppError);
    });
  });

  describe("parseAdminBookingQuotationUpdate", () => {
    it("parses valid custom quotation (default mode) without status-change flags", () => {
      const parsed = parseAdminBookingQuotationUpdate({
        quotedAmountInr: "25000",
        quotationNotes: "  Includes 4 bouncers  ",
      });

      expect(parsed).toEqual({
        mode: "CUSTOM",
        quotedAmountInr: 25000,
        quotationNotes: "Includes 4 bouncers",
      });
    });

    it("parses existing-package quotation with optional booking-specific price override", () => {
      const pkgId = "550e8400-e29b-41d4-a716-446655440011";
      const parsed = parseAdminBookingQuotationUpdate({
        mode: "EXISTING_PACKAGE",
        packageId: pkgId,
        quotedAmountInr: 19500,
        quotationNotes: "Festival discount applied",
      });

      expect(parsed).toEqual({
        mode: "EXISTING_PACKAGE",
        packageId: pkgId,
        quotedAmountInr: 19500,
        quotationNotes: "Festival discount applied",
      });
    });

    it("parses full custom quotation snapshot fields", () => {
      const parsed = parseAdminBookingQuotationUpdate({
        mode: "CUSTOM",
        quotedAmountInr: 32000,
        serviceDetails: "VIP Escort + Gate Control",
        staffDetails: "5 senior bouncers",
        includedStaffCount: 5,
        durationLabel: "10 hours",
        quotationNotes: "50% advance",
      });

      expect(parsed).toEqual({
        mode: "CUSTOM",
        quotedAmountInr: 32000,
        serviceDetails: "VIP Escort + Gate Control",
        staffDetails: "5 senior bouncers",
        includedStaffCount: 5,
        durationLabel: "10 hours",
        quotationNotes: "50% advance",
      });
    });

    it("rejects markQuotationShared or other unexpected fields", () => {
      expect(() =>
        parseAdminBookingQuotationUpdate({
          quotedAmountInr: 5000,
          markQuotationShared: true,
        }),
      ).toThrowError(AppError);
    });

    it("rejects non-integer, zero, negative, or oversized amounts", () => {
      expect(() =>
        parseAdminBookingQuotationUpdate({ quotedAmountInr: 0 }),
      ).toThrowError(AppError);
      expect(() =>
        parseAdminBookingQuotationUpdate({ quotedAmountInr: -500 }),
      ).toThrowError(AppError);
      expect(() =>
        parseAdminBookingQuotationUpdate({ quotedAmountInr: 100.5 }),
      ).toThrowError(AppError);
    });

    it("rejects unexpected fields", () => {
      expect(() =>
        parseAdminBookingQuotationUpdate({
          quotedAmountInr: 5000,
          adminOverride: true,
        }),
      ).toThrowError(AppError);
    });
  });
});
