"use client";

import { BOOKING_STATUS_LABELS, type BookingStatusValue } from "@/lib/booking-constants";
import { cn } from "@/utils/cn";

/**
 * Shared visual primitives for the Admin Bookings and Reports screens.
 * Palette: Gold #E6B325 / #B8860B · Dark #111111 / #292929 · Light #D6D6D6 / #FAF9F6
 */

const PATHS: Record<string, string> = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  filter: "M3 5h18l-7 8v6l-4-2v-4z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5L20 7",
  chat: "M4 5h16v11H8l-4 4z",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  tag: "M3 12V4h8l10 10-8 8z M7.5 8.5h.01",
  refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
  report: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0",
};

export function Icon({ n, size = 16 }: { n: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[n]} />
    </svg>
  );
}

const PILL: Record<BookingStatusValue, string> = {
  COMPLETED: "bg-[#111111] text-[#E6B325]",
  CONFIRMED: "bg-[#111111] text-[#FAF9F6]",
  STAFF_ASSIGNED: "bg-[#292929] text-[#FAF9F6]",
  PENDING: "border border-[#B8860B] text-[#B8860B]",
  UNDER_REVIEW: "border border-[#B8860B] text-[#B8860B]",
  QUOTATION_SHARED: "bg-[#E6B325] text-[#111111]",
  CANCELLED: "bg-[#D6D6D6] text-[#292929] line-through",
};

/** Booking status pill. Accepts the enum value (e.g. QUOTATION_SHARED). */
export function StatusPill({ status }: { status: string }) {
  const label = BOOKING_STATUS_LABELS[status as BookingStatusValue] ?? status;
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        PILL[status as BookingStatusValue] ?? "bg-[#D6D6D6] text-[#292929]",
      )}
    >
      {label}
    </span>
  );
}

const NOTIFY_PILL: Record<string, string> = {
  SENT: "border border-[#D6D6D6] text-[#292929]",
  PENDING: "border border-[#B8860B] text-[#B8860B]",
  PROCESSING: "border border-[#B8860B] text-[#B8860B]",
  FAILED: "bg-red-100 text-red-800 font-bold",
  ABANDONED: "bg-red-100 text-red-800 font-bold",
};

/** Business-notification delivery state. Failures stay red so they are never missed. */
export function NotifyPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        NOTIFY_PILL[status] ?? "bg-[#D6D6D6] text-[#292929]",
      )}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#111111] text-xs font-bold text-[#E6B325]">
      {initials(name)}
    </span>
  );
}

/** Form control + button class strings in the shared palette. */
export const FIELD =
  "w-full rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#111111] outline-none placeholder:text-[#292929]/60 focus:border-[#B8860B] focus:ring-2 focus:ring-[#E6B325] disabled:opacity-60";
export const BTN_GOLD =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6B325] px-4 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#B8860B] hover:text-[#FAF9F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_INK =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#111111] px-3.5 py-1.5 text-sm font-semibold text-[#E6B325] transition hover:bg-[#292929] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_OUTLINE =
  "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#111111] px-4 py-2 text-sm font-bold text-[#111111] transition hover:bg-[#111111] hover:text-[#E6B325] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
