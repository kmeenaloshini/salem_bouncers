/**
 * Asia/Kolkata (IST, UTC+05:30) event and availability interval helpers.
 * Pure functions usable on both server and client.
 */

export const IST_TIMEZONE = "Asia/Kolkata";
const IST_OFFSET = "+05:30";

export class InvalidBookingIntervalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidBookingIntervalError";
  }
}

export function toIsoDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addCalendarDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Strictly parses 24-hour ("18:00", "9:30") or 12-hour ("6:00 PM", "12:30 AM") time strings.
 * Throws InvalidBookingIntervalError if the time string is incomplete or invalid.
 */
export function parseTimeTo24Hour(raw: string): { hh: number; mm: number } {
  const trimmed = raw.trim();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hh = Number(match12[1]);
    const mm = Number(match12[2]);
    const period = match12[3].toUpperCase();
    if (hh >= 1 && hh <= 12 && mm >= 0 && mm <= 59) {
      if (period === "AM") hh = hh === 12 ? 0 : hh;
      else hh = hh === 12 ? 12 : hh + 12;
      return { hh, mm };
    }
  }

  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hh = Number(match24[1]);
    const mm = Number(match24[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return { hh, mm };
    }
  }

  throw new InvalidBookingIntervalError(
    `Booking start time "${raw}" is invalid or incomplete. Admin review required.`,
  );
}

export function buildIstDate(dateStr: string, hh: number, mm: number, ss = 0): Date {
  const h = String(hh).padStart(2, "0");
  const m = String(mm).padStart(2, "0");
  const s = String(ss).padStart(2, "0");
  return new Date(`${dateStr}T${h}:${m}:${s}${IST_OFFSET}`);
}

export function formatIstTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatIstDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export interface ParsedBookingInterval {
  startAt: Date;
  endAt: Date;
  eventDateStr: string;
  endDateStr: string | null;
  isMultiDay: boolean;
  endTimeDisplay: string;
}

/**
 * Computes the exact half-open [startAt, endAt) UTC interval for a booking using Asia/Kolkata (IST).
 * Rejects incomplete/invalid startTime, durationLabel, or missing multi-day endDate rather than guessing.
 */
export function parseBookingEventInterval(booking: {
  eventDate: Date;
  endDate: Date | null;
  startTime: string;
  durationLabel: string;
}): ParsedBookingInterval {
  const eventDateStr = toIsoDateString(booking.eventDate);
  const endDateStr = booking.endDate ? toIsoDateString(booking.endDate) : null;
  const { hh, mm } = parseTimeTo24Hour(booking.startTime);
  const startAt = buildIstDate(eventDateStr, hh, mm, 0);

  const normalizedDuration = booking.durationLabel.trim().toLowerCase();
  const isMultiDay =
    Boolean(endDateStr && endDateStr > eventDateStr) || normalizedDuration.includes("multiple");

  let endAt: Date;
  if (isMultiDay) {
    if (!endDateStr || endDateStr < eventDateStr) {
      throw new InvalidBookingIntervalError(
        "Multi-day booking is missing a valid end date. Admin review required.",
      );
    }
    endAt = buildIstDate(addCalendarDays(endDateStr, 1), 0, 0, 0);
  } else if (normalizedDuration.includes("full day")) {
    endAt = buildIstDate(addCalendarDays(eventDateStr, 1), 0, 0, 0);
  } else {
    const hoursMatch = normalizedDuration.match(/(\d+(?:\.\d+)?)\s*hour/);
    if (!hoursMatch) {
      throw new InvalidBookingIntervalError(
        `Booking duration "${booking.durationLabel}" is incomplete or unrecognized. Admin review required.`,
      );
    }
    const hours = Number(hoursMatch[1]);
    if (!Number.isFinite(hours) || hours <= 0) {
      throw new InvalidBookingIntervalError(
        `Booking duration "${booking.durationLabel}" must be positive. Admin review required.`,
      );
    }
    endAt = new Date(startAt.getTime() + hours * 60 * 60 * 1000);
  }

  if (endAt.getTime() <= startAt.getTime()) {
    throw new InvalidBookingIntervalError("Booking end time must be after start time.");
  }

  const displayEndInstant = new Date(endAt.getTime() - (endAt.getUTCHours() === 18 && endAt.getUTCMinutes() === 30 && endAt.getUTCSeconds() === 0 ? 1000 : 0));

  return {
    startAt,
    endAt,
    eventDateStr,
    endDateStr,
    isMultiDay,
    endTimeDisplay: isMultiDay
      ? `${endDateStr} · 11:59 PM IST`
      : normalizedDuration.includes("full day")
        ? `${eventDateStr} · 11:59 PM IST`
        : `${formatIstTime(displayEndInstant)} IST`,
  };
}

/**
 * Computes half-open [startAt, endAt) in IST for an admin staff unavailability record.
 * Full-day blocks run from 00:00 IST on start date to 00:00 IST on the day after endDate.
 */
export function parseAvailabilityInterval(input: {
  date: string;
  endDate?: string | null;
  isFullDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
}): { startAt: Date; endAt: Date } {
  const finalDate = input.endDate && input.endDate >= input.date ? input.endDate : input.date;

  if (input.isFullDay) {
    return {
      startAt: buildIstDate(input.date, 0, 0, 0),
      endAt: buildIstDate(addCalendarDays(finalDate, 1), 0, 0, 0),
    };
  }

  const start = parseTimeTo24Hour(input.startTime ?? "");
  const end = parseTimeTo24Hour(input.endTime ?? "");
  return {
    startAt: buildIstDate(input.date, start.hh, start.mm, 0),
    endAt: buildIstDate(finalDate, end.hh, end.mm, 0),
  };
}

export const BOOKING_BUFFER_MS = 60 * 60 * 1000;

export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

/**
 * Checks whether a requested interval [aStart, aEnd) conflicts with an existing booking interval
 * [bStart, bEnd) expanded by a symmetric buffer (default 1 hour) before and after the existing booking.
 * Boundary-touching intervals (ending exactly 1 hour before or starting exactly 1 hour after)
 * are treated as conflicting.
 */
export function intervalsOverlapWithBuffer(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
  bufferMs: number = BOOKING_BUFFER_MS,
): boolean {
  const bufferedStart = bStart.getTime() - bufferMs;
  const bufferedEnd = bEnd.getTime() + bufferMs;
  return aStart.getTime() <= bufferedEnd && bufferedStart <= aEnd.getTime();
}
