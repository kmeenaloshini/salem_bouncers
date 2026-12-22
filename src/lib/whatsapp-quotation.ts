import type {
  AdminBookingDetail,
  AdminBookingQuotationSnapshot,
} from "@/types/booking-api";

export interface QuotationWhatsAppOverrides {
  quotedAmountInr?: number | null;
  quotationNotes?: string | null;
  quotationSnapshot?: AdminBookingQuotationSnapshot | null;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * Formats the customer's E.164 phone number for wa.me links (digits only, no '+').
 * Returns null if no valid digit sequence is available.
 */
export function formatWhatsAppPhone(normalizedPhone: string): string | null {
  const digits = normalizedPhone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

/**
 * Builds a prefilled quotation message for manual admin review in WhatsApp.
 * Supports both existing-package quotations and custom quotations without
 * exposing any internal salary or commission data.
 */
export function buildQuotationWhatsAppMessage(
  booking: AdminBookingDetail,
  overrides: QuotationWhatsAppOverrides = {},
): string {
  const snapshot = overrides.quotationSnapshot ?? booking.quotationSnapshot ?? null;
  const amount =
    overrides.quotedAmountInr ?? snapshot?.quotedAmountInr ?? booking.quotedAmountInr;

  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("A valid quotation amount is required to build the WhatsApp message.");
  }

  const notes = (
    overrides.quotationNotes ??
    snapshot?.conditions ??
    booking.quotationNotes ??
    ""
  ).trim();
  const dateText = booking.endDate
    ? `${booking.eventDate} to ${booking.endDate}`
    : booking.eventDate;
  const requestedServices =
    booking.services.map((s) => s.serviceNameSnapshot).join(", ") || "As requested";
  const servicesText = snapshot?.serviceDetails || requestedServices;
  const durationText = snapshot?.durationLabel || booking.durationLabel;

  let selectionLines: string[];
  if (snapshot?.mode === "EXISTING_PACKAGE" && snapshot.packageName) {
    selectionLines = [
      `Selected Package: ${snapshot.packageName}${snapshot.packageCode ? ` (${snapshot.packageCode})` : ""}`,
      `Staff Details: ${snapshot.staffDetails}`,
    ];
  } else if (snapshot?.mode === "CUSTOM") {
    selectionLines = [`Staff Details: ${snapshot.staffDetails}`];
  } else if (booking.bookingModel === "CONSULTANCY") {
    selectionLines = [
      booking.staffSelections.length > 0
        ? `Selected Staff: ${booking.staffSelections
            .map(
              (s) =>
                `${s.staffNameSnapshot}${
                  s.consultancyPriceSnapshot ? ` (${formatInr(s.consultancyPriceSnapshot)})` : ""
                }`,
            )
            .join(", ")} (Total staff required: ${booking.staffCount})`
        : `Booking Model: Consultancy (${booking.staffCount} staff required; Salem Bouncers to assign suitable staff)`,
    ];
  } else {
    selectionLines = [
      `Selected Packages: ${
        booking.packageSelections
          .map(
            (p) =>
              `${p.packageNameSnapshot} × ${p.quantity} (${formatInr(p.unitPriceInrSnapshot)})`,
          )
          .join(", ") || "As selected"
      } (Total staff required: ${booking.staffCount})`,
    ];
  }

  const lines = [
    `Hello ${booking.fullName},`,
    "",
    `Thank you for your booking request with Salem Bouncers.`,
    "",
    `Booking Reference: ${booking.referenceNumber}`,
    `Event: ${booking.eventType}`,
    `Event Date: ${dateText}`,
    `Time & Duration: ${booking.startTime} (${durationText})`,
    `Venue: ${booking.venue}`,
    `Services: ${servicesText}`,
    ...selectionLines,
    `Quotation Amount: ${formatInr(amount)}`,
  ];

  if (notes) {
    lines.push(`Quotation Notes & Conditions: ${notes}`);
  }

  lines.push(
    "",
    "Please review the quotation details above and reply to confirm if you would like us to proceed.",
  );

  return lines.join("\n");
}

/**
 * Builds a https://wa.me/<phone>?text=<encoded> URL for manual WhatsApp sharing.
 */
export function buildQuotationWhatsAppUrl(
  booking: AdminBookingDetail,
  overrides: QuotationWhatsAppOverrides = {},
): string {
  const phone = formatWhatsAppPhone(booking.normalizedPhone);
  if (!phone) {
    throw new Error("Customer phone number is invalid for WhatsApp.");
  }
  const message = buildQuotationWhatsAppMessage(booking, overrides);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
