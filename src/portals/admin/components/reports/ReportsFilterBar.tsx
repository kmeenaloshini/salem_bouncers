"use client";

import { BOOKING_STATUS_LABELS } from "@/lib/booking-constants";
import { cn } from "@/utils/cn";
import {
  REPORT_BOOKING_STATUSES,
  REPORT_GRANULARITIES,
  REPORT_PAYMENT_METHOD_LABELS,
  REPORT_PAYMENT_METHODS,
  REPORT_PAYMENT_STATUS_LABELS,
  REPORT_PAYMENT_STATUSES,
  type ReportDateBasis,
  type ReportGranularity,
} from "@/types/reports-api";
import { BTN_INK, FIELD } from "../bookings/bookingUi";
import { RIcon } from "./report-icons";
import { RANGE_PRESETS, REPORT_CARD, defaultGranularity, presetRange, type RangePreset } from "./report-utils";

export interface ReportFilterState {
  preset: RangePreset;
  from: string;
  to: string;
  granularity: ReportGranularity;
  dateBasis: ReportDateBasis;
  staffId: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentMethod: string;
}

export const GRANULARITY_LABELS: Record<ReportGranularity, string> = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
  year: "Yearly",
};

/** Opens on the Daily tab: the last 7 days grouped by day. */
export function initialFilters(): ReportFilterState {
  return {
    preset: "7d",
    ...presetRange("7d"),
    granularity: "day",
    dateBasis: "booked",
    staffId: "",
    bookingStatus: "",
    paymentStatus: "",
    paymentMethod: "",
  };
}

/** How many filters beyond the period are active (shown on the Filters button). */
export function activeFilterCount(f: ReportFilterState): number {
  return [f.staffId, f.bookingStatus, f.paymentStatus, f.paymentMethod].filter(Boolean).length + (f.dateBasis === "event" ? 1 : 0);
}

interface Props {
  filters: ReportFilterState;
  onChange: (next: ReportFilterState) => void;
  staffOptions: { id: string; code: string; displayName: string; isActive: boolean }[];
  rangeError: string | null;
}

const LABEL = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#292929]/80";

export default function ReportsFilterBar({ filters, onChange, staffOptions, rangeError }: Props) {
  const set = (patch: Partial<ReportFilterState>) => onChange({ ...filters, ...patch });

  return (
    <section id="report-filters" className={`${REPORT_CARD} mb-6 overflow-hidden`} aria-label="Report filters">
      <div className="flex items-center gap-3 border-b border-[#D6D6D6] bg-[#FAF9F6] px-4 py-3 md:px-6">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#111111] text-[#E6B325]">
          <RIcon n="layers" size={18} />
        </span>
        <div>
          <h2 className="text-base font-bold normal-case tracking-normal text-[#111111] [font-family:inherit]">Filter this report</h2>
          <p className="text-xs text-[#292929]/75">Every chart, figure and table below updates to match.</p>
        </div>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2 md:p-6 lg:grid-cols-4">
        <div>
          <label className={LABEL} htmlFor="rpt-preset">
            Period
          </label>
          <select
            id="rpt-preset"
            className={cn(FIELD, "cursor-pointer")}
            value={filters.preset}
            onChange={(e) => {
              const preset = e.target.value as RangePreset;
              if (preset === "custom") set({ preset });
              else set({ preset, ...presetRange(preset), granularity: defaultGranularity(preset) });
            }}
          >
            {RANGE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-from">
            From
          </label>
          <input
            id="rpt-from"
            type="date"
            className={FIELD}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => set({ preset: "custom", from: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-to">
            To
          </label>
          <input
            id="rpt-to"
            type="date"
            className={FIELD}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => set({ preset: "custom", to: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-group">
            Group charts by
          </label>
          <select
            id="rpt-group"
            className={cn(FIELD, "cursor-pointer")}
            value={filters.granularity}
            onChange={(e) => set({ granularity: e.target.value as ReportGranularity })}
          >
            {REPORT_GRANULARITIES.map((g) => (
              <option key={g} value={g}>
                {GRANULARITY_LABELS[g]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="rpt-staff">
            Staff member
          </label>
          <select id="rpt-staff" className={cn(FIELD, "cursor-pointer")} value={filters.staffId} onChange={(e) => set({ staffId: e.target.value })}>
            <option value="">All staff</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.displayName} ({s.code}){s.isActive ? "" : " – inactive"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-bstatus">
            Booking status
          </label>
          <select
            id="rpt-bstatus"
            className={cn(FIELD, "cursor-pointer")}
            value={filters.bookingStatus}
            onChange={(e) => set({ bookingStatus: e.target.value })}
          >
            <option value="">All statuses</option>
            {REPORT_BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {BOOKING_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-pstatus">
            Payment status
          </label>
          <select
            id="rpt-pstatus"
            className={cn(FIELD, "cursor-pointer")}
            value={filters.paymentStatus}
            onChange={(e) => set({ paymentStatus: e.target.value })}
          >
            <option value="">All payment statuses</option>
            {REPORT_PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {REPORT_PAYMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="rpt-method">
            Payment method
          </label>
          <select
            id="rpt-method"
            className={cn(FIELD, "cursor-pointer")}
            value={filters.paymentMethod}
            onChange={(e) => set({ paymentMethod: e.target.value })}
          >
            <option value="">All methods</option>
            {REPORT_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {REPORT_PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6D6D6] bg-[#FAF9F6] px-4 py-3 md:px-6">
        <div className="flex items-center gap-2 text-xs text-[#292929]">
          <span className="font-semibold">Booking date =</span>
          <div role="group" aria-label="Booking date basis" className="inline-flex rounded-xl border border-[#D6D6D6] bg-white p-1">
            {(["booked", "event"] as const).map((basis) => (
              <button
                key={basis}
                type="button"
                aria-pressed={filters.dateBasis === basis}
                onClick={() => set({ dateBasis: basis })}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]",
                  filters.dateBasis === basis ? "bg-[#111111] text-[#E6B325] shadow" : "text-[#292929] hover:bg-[#D6D6D6]",
                )}
              >
                {basis === "booked" ? "Date booked" : "Event date"}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className={BTN_INK} onClick={() => onChange(initialFilters())}>
          Reset filters
        </button>
      </div>
      {rangeError && (
        <p role="alert" className="border-t border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 md:px-6">
          {rangeError}
        </p>
      )}
    </section>
  );
}
