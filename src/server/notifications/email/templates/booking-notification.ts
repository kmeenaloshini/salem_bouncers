import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { escapeHtml, type BuiltEmail } from "./enquiry-notification";

const BOOKING_MODEL_LABELS = {
  CONSULTANCY: "Consultancy",
  PACKAGE: "Package",
} as const;

export interface BookingEmailData {
  referenceNumber: string;
  bookingModel: "CONSULTANCY" | "PACKAGE";
  fullName: string;
  normalizedPhone: string;
  email: string;
  eventType: string;
  eventDate: Date;
  endDate: Date | null;
  startTime: string;
  durationLabel: string;
  venue: string;
  staffCount: number;
  notes: string | null;
  submittedAt: Date;
  services: string[];
  selectedStaff: string[];
  selectedPackages: { name: string; quantity: number }[];
}

function formatPhone(e164: string): string {
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function formatSubmittedAt(date: Date): string {
  return `${new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date)} IST`;
}

export function buildBookingEmail(data: BookingEmailData, businessName: string): BuiltEmail {
  const phone = formatPhone(data.normalizedPhone);
  const submitted = formatSubmittedAt(data.submittedAt);
  const modelLabel = BOOKING_MODEL_LABELS[data.bookingModel];
  const dateRange = data.endDate
    ? `${formatDate(data.eventDate)} – ${formatDate(data.endDate)}`
    : formatDate(data.eventDate);

  const selectionText =
    data.bookingModel === "CONSULTANCY"
      ? data.selectedStaff.length > 0
        ? data.selectedStaff.join(", ")
        : "No specific staff selected (admin to assign)"
      : data.selectedPackages.map((p) => `${p.name} x${p.quantity}`).join(", ");

  const subject = `New booking request ${data.referenceNumber}`;

  const text = [
    `New booking request received on the ${businessName} website`,
    "",
    `Reference:  ${data.referenceNumber}`,
    `Model:      ${modelLabel}`,
    `Received:   ${submitted}`,
    `Customer:   ${data.fullName}`,
    `Mobile:     ${phone}`,
    `Email:      ${data.email}`,
    "",
    `Event:      ${data.eventType}`,
    `Date:       ${dateRange}`,
    `Time:       ${data.startTime} (${data.durationLabel})`,
    `Venue:      ${data.venue}`,
    `Staff req:  ${data.staffCount}`,
    `Services:   ${data.services.join(", ")}`,
    `Selection:  ${selectionText}`,
    "",
    "Notes:",
    data.notes ?? "None",
    "",
    "Please contact the customer via phone/WhatsApp or email to confirm availability and share a quotation.",
  ].join("\n");

  const row = (label: string, valueHtml: string) =>
    `<tr><td style="padding:7px 14px 7px 0;color:#6b6252;font-size:13px;white-space:nowrap;vertical-align:top;">${label}</td>` +
    `<td style="padding:7px 0;color:#171411;font-size:14px;vertical-align:top;">${valueHtml}</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f5f1e8;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6d8bd;border-radius:12px;">
      <tr><td style="background:#080706;color:#e6b325;padding:16px 22px;border-radius:12px 12px 0 0;font-size:16px;font-weight:bold;">
        ${escapeHtml(businessName)} – New booking request
      </td></tr>
      <tr><td style="padding:20px 22px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          ${row("Reference", `<strong>${escapeHtml(data.referenceNumber)}</strong>`)}
          ${row("Model", escapeHtml(modelLabel))}
          ${row("Received", escapeHtml(submitted))}
          ${row("Customer", escapeHtml(data.fullName))}
          ${row("Mobile", `<a href="tel:${escapeHtml(data.normalizedPhone)}" style="color:#8f630a;">${escapeHtml(phone)}</a>`)}
          ${row("Email", `<a href="mailto:${escapeHtml(data.email)}" style="color:#8f630a;">${escapeHtml(data.email)}</a>`)}
          ${row("Event", escapeHtml(data.eventType))}
          ${row("Date", escapeHtml(dateRange))}
          ${row("Time", escapeHtml(`${data.startTime} (${data.durationLabel})`))}
          ${row("Venue", escapeHtml(data.venue))}
          ${row("Staff count", String(data.staffCount))}
          ${row("Services", escapeHtml(data.services.join(", ")))}
          ${row("Selection", escapeHtml(selectionText))}
          ${row("Notes", data.notes ? `<div style="white-space:pre-wrap;">${escapeHtml(data.notes)}</div>` : '<span style="color:#8a8170;">None</span>')}
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html, replyTo: data.email };
}

export function buildBookingCustomerAcknowledgementEmail(
  data: Pick<BookingEmailData, "fullName" | "referenceNumber">,
  trackingUrl: string,
): BuiltEmail {
  const subject = "Your Salem Bouncers Booking Request Has Been Received";

  const text = [
    `Hello ${data.fullName},`,
    "",
    "Thank you for choosing Salem Bouncers!",
    "",
    "Your booking request has been successfully received.",
    "",
    `Your Booking Reference: ${data.referenceNumber}`,
    "",
    "Your booking is currently pending. Our team will contact you shortly to discuss your requirements.",
    "",
    "Please note: Your booking is not yet confirmed. It will be confirmed only after our team contacts you.",
    "",
    "Track Your Booking:",
    trackingUrl,
    "",
    "Please keep your booking reference safe for future reference.",
    "",
    "Thank you,",
    "Salem Bouncers Team",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f5f1e8;font-family:Arial,Helvetica,sans-serif;color:#171411;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6d8bd;border-radius:12px;">
      <tr><td style="background:#080706;color:#e6b325;padding:16px 22px;border-radius:12px 12px 0 0;font-size:16px;font-weight:bold;">
        Salem Bouncers – Booking Request Received
      </td></tr>
      <tr><td style="padding:22px;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 12px;">Hello ${escapeHtml(data.fullName)},</p>
        <p style="margin:0 0 12px;">Thank you for choosing Salem Bouncers!</p>
        <p style="margin:0 0 12px;">Your booking request has been successfully received.</p>
        <p style="margin:0 0 12px;padding:10px 14px;background:#faf6ee;border:1px solid #e6d8bd;border-radius:8px;">
          <strong>Your Booking Reference:</strong> ${escapeHtml(data.referenceNumber)}
        </p>
        <p style="margin:0 0 12px;">Your booking is currently pending. Our team will contact you shortly to discuss your requirements.</p>
        <p style="margin:0 0 12px;"><strong>Please note:</strong> Your booking is not yet confirmed. It will be confirmed only after our team contacts you.</p>
        <p style="margin:0 0 12px;">
          <strong>Track Your Booking:</strong><br />
          <a href="${escapeHtml(trackingUrl)}" style="color:#8f630a;word-break:break-all;">${escapeHtml(trackingUrl)}</a>
        </p>
        <p style="margin:0 0 16px;">Please keep your booking reference safe for future reference.</p>
        <p style="margin:0;">Thank you,<br />Salem Bouncers Team</p>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
