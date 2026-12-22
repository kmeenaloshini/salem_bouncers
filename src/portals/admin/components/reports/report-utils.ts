import type { ReportGranularity } from "@/types/reports-api";
import { inr } from "@/utils/format";

/** Palette shared by every chart on the Reports screen. */
export const REPORT_COLORS = {
  gold: "#E6B325",
  darkGold: "#B8860B",
  ink: "#111111",
  charcoal: "#292929",
  grey: "#D6D6D6",
  red: "#B91C1C",
  green: "#15803D",
  /** Light gold, for the second tone of a gold gradient. */
  lightGold: "#F3D77A",
  /** Mid grey, for secondary chart series. */
  slate: "#8C8C8C",
  /** Complementary accent, used sparingly for status colours in charts. */
  teal: "#2F7D6B",
} as const;

/** Segment colours for donut charts: the brand palette first, accents last. */
export const REPORT_PALETTE = ["#E6B325", "#111111", "#B8860B", "#8C8C8C", "#2F7D6B", "#F3D77A", "#D6D6D6"] as const;

/** Card surface shared by every panel on the Reports screen. */
export const REPORT_CARD =
  "rounded-2xl border border-[#D6D6D6] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04),0_10px_28px_-14px_rgba(17,17,17,0.18)]";

export function money(n: number): string {
  return n < 0 ? `-${inr(-n)}` : inr(n);
}

export function istToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type RangePreset = "7d" | "6w" | "30d" | "6m" | "month" | "last-month" | "12m" | "year" | "custom";

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "6w", label: "Last 6 weeks" },
  { value: "30d", label: "Last 30 days" },
  { value: "6m", label: "Last 6 months" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "12m", label: "Last 12 months" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom range" },
];

export function presetRange(preset: Exclude<RangePreset, "custom">, today = istToday()): { from: string; to: string } {
  const monthStart = `${today.slice(0, 7)}-01`;
  switch (preset) {
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "6w": {
      // Monday of the current week, five weeks back: six weekly columns including this week.
      const dow = new Date(`${today}T00:00:00.000Z`).getUTCDay();
      return { from: addDays(today, -((dow + 6) % 7) - 35), to: today };
    }
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "6m": {
      const y = Number(today.slice(0, 4));
      const m = Number(today.slice(5, 7));
      return { from: new Date(Date.UTC(y, m - 6, 1)).toISOString().slice(0, 10), to: today };
    }
    case "month":
      return { from: monthStart, to: today };
    case "last-month": {
      const to = addDays(monthStart, -1);
      return { from: `${to.slice(0, 7)}-01`, to };
    }
    case "12m": {
      const y = Number(today.slice(0, 4));
      const m = Number(today.slice(5, 7));
      const start = new Date(Date.UTC(y, m - 12, 1));
      return { from: start.toISOString().slice(0, 10), to: today };
    }
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

export function defaultGranularity(preset: RangePreset): ReportGranularity {
  if (preset === "6w") return "week";
  if (preset === "6m" || preset === "12m" || preset === "year") return "month";
  return "day";
}

/** Header tabs (Daily / Weekly / Monthly) and the real range + grouping each one selects. */
export const PERIOD_TABS: { label: string; preset: Exclude<RangePreset, "custom"> }[] = [
  { label: "Daily", preset: "7d" },
  { label: "Weekly", preset: "6w" },
  { label: "Monthly", preset: "6m" },
];

export function daysInclusive(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000) + 1;
}

interface ReportParamFilters {
  from: string;
  to: string;
  dateBasis: string;
  staffId: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentMethod: string;
}

/** Query string for GET /api/admin/reports (records, CSV) from the screen filters. */
export function buildReportParams(
  filters: ReportParamFilters,
  type: string,
  extra: Record<string, string> = {},
): URLSearchParams {
  const params = new URLSearchParams({ type, dateBasis: filters.dateBasis, ...extra });
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.staffId) params.set("staffId", filters.staffId);
  if (filters.bookingStatus) params.set("bookingStatus", filters.bookingStatus);
  if (filters.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
  if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
  return params;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Short axis label for a bucket start date (YYYY-MM-DD or YYYY-MM). */
export function bucketLabel(bucket: string, granularity: ReportGranularity): string {
  const y = bucket.slice(0, 4);
  const m = MONTHS[Number(bucket.slice(5, 7)) - 1] ?? "";
  if (granularity === "year") return y;
  if (granularity === "month") return `${m} ${y.slice(2)}`;
  return `${Number(bucket.slice(8, 10))} ${m}`;
}

export function monthLabel(bucket: string): string {
  return bucketLabel(`${bucket}-01`, "month");
}

export function pct(n: number | null, digits = 1): string {
  return n === null ? "—" : `${n.toFixed(digits).replace(/\.0$/, "")}%`;
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
