"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "@/utils/cn";
import type { ApiResponse } from "@/types/enquiry-api";
import type { ReportsAnalyticsResult } from "@/types/reports-api";
import { BTN_GOLD, BTN_INK, Icon } from "../components/bookings/bookingUi";
import ReportRecordsTable from "../components/reports/ReportRecordsTable";
import ReportsAnalyticsView from "../components/reports/ReportsAnalyticsView";
import ReportsFilterBar, {
  GRANULARITY_LABELS,
  activeFilterCount,
  initialFilters,
  type ReportFilterState,
} from "../components/reports/ReportsFilterBar";
import { RIcon } from "../components/reports/report-icons";
import { PERIOD_TABS, REPORT_CARD, daysInclusive, defaultGranularity, presetRange } from "../components/reports/report-utils";

/* Palette (Reports): Gold #E6B325 / #B8860B · Dark #111111 / #292929 · Light #D6D6D6 / #FAF9F6 */

function validateRange(f: ReportFilterState): string | null {
  if (!f.from || !f.to) return "Choose both a start and an end date.";
  if (f.to < f.from) return "End date cannot be earlier than start date.";
  return null;
}

function SkeletonBlock({ className }: { className: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-[#D6D6D6]/60", className)} />;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6B325]/30 bg-[#292929]/70 px-3 py-1 text-xs font-medium text-[#FAF9F6]">
      {children}
    </span>
  );
}

export default function ReportsPage() {
  const [filters, setFilters] = useState<ReportFilterState>(initialFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [data, setData] = useState<ReportsAnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);

  const rangeError = validateRange(filters);
  const extraFilters = activeFilterCount(filters);

  const query = useMemo(() => {
    const params = new URLSearchParams({
      from: filters.from,
      to: filters.to,
      granularity: filters.granularity,
      dateBasis: filters.dateBasis,
    });
    if (filters.staffId) params.set("staffId", filters.staffId);
    if (filters.bookingStatus) params.set("bookingStatus", filters.bookingStatus);
    if (filters.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    return params.toString();
  }, [filters]);

  /** Returns true when the report loaded, so a manual refresh can confirm it. */
  const load = useCallback(
    async (signal?: AbortSignal): Promise<boolean> => {
      if (rangeError) return false;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/reports/analytics?${query}`, { cache: "no-store", signal });
        const json = (await res.json()) as ApiResponse<ReportsAnalyticsResult>;
        if (!res.ok || !json.success) {
          const failure = !json.success ? json.error : null;
          const firstField = failure?.fieldErrors ? Object.values(failure.fieldErrors)[0] : undefined;
          throw new Error(firstField ?? failure?.message ?? "Failed to load reports.");
        }
        setData(json.data);
        return true;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return false;
        setError(err instanceof Error ? err.message : "Failed to load reports.");
        return false;
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [query, rangeError],
  );

  useEffect(() => {
    setRefreshedAt(null);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const refresh = async () => {
    const ok = await load();
    if (ok) setRefreshedAt(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
  };

  const activeTab = PERIOD_TABS.find((t) => t.preset === filters.preset);
  const days = rangeError ? 0 : daysInclusive(filters.from, filters.to);
  const groupLabel = GRANULARITY_LABELS[filters.granularity];
  const filterBadge = extraFilters + (activeTab ? 0 : 1);

  return (
    <div className="-m-4 min-h-full bg-[#FAF9F6] p-4 text-[#111111] md:-m-8 md:p-8">
      {/* Header */}
      <header className="relative mb-6 overflow-hidden rounded-3xl bg-[#111111] text-[#FAF9F6] shadow-[0_24px_50px_-24px_rgba(17,17,17,0.85)]">
        <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-[#E6B325]/20" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-52 w-52 rounded-full border border-[#E6B325]/30" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#E6B325]/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 p-5 md:p-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E6B325]/40 px-3 py-1 text-xs font-semibold text-[#E6B325]">
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E6B325]" />
              Live from your database
            </p>
            <h1 className="mt-3 text-4xl text-[#FAF9F6] md:text-5xl">
              Business <span className="text-[#E6B325]">Reports</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D6D6D6]">
              Bookings, revenue and payouts for Salem Bouncers.{" "}
              {rangeError ? "" : `${filters.from} to ${filters.to} (IST), compared with the previous ${days} day${days === 1 ? "" : "s"}.`}
            </p>
            {!rangeError && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Chip>
                  <RIcon n="calendar" size={14} className="text-[#E6B325]" />
                  {filters.from} → {filters.to}
                </Chip>
                <Chip>
                  <RIcon n="layers" size={14} className="text-[#E6B325]" />
                  Grouped {groupLabel.toLowerCase()}
                </Chip>
                <Chip>
                  <RIcon n="clock" size={14} className="text-[#E6B325]" />
                  {filters.dateBasis === "event" ? "By event date" : "By date booked"}
                </Chip>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center xl:justify-end">
            <div role="tablist" aria-label="Report period" className="inline-flex rounded-xl border border-[#292929] bg-[#292929]/70 p-1">
              {PERIOD_TABS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  role="tab"
                  aria-selected={activeTab?.preset === t.preset}
                  onClick={() => setFilters({ ...filters, preset: t.preset, ...presetRange(t.preset), granularity: defaultGranularity(t.preset) })}
                  className={cn(
                    "flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] sm:flex-none",
                    activeTab?.preset === t.preset ? "bg-[#E6B325] text-[#111111] shadow" : "text-[#D6D6D6] hover:bg-[#111111] hover:text-[#E6B325]",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="report-filters"
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325]",
                showFilters ? "border-[#E6B325] bg-[#E6B325]/15 text-[#E6B325]" : "border-[#E6B325]/50 text-[#E6B325] hover:bg-[#E6B325]/10",
              )}
            >
              <Icon n="filter" />
              Filters
              {filterBadge > 0 && <span className="rounded-full bg-[#E6B325] px-1.5 text-xs font-bold text-[#111111]">{filterBadge}</span>}
            </button>
            <button type="button" onClick={() => void refresh()} disabled={loading || Boolean(rangeError)} className={cn(BTN_GOLD, "shadow-lg shadow-[#B8860B]/30")}>
              <Icon n="refresh" />
              {loading ? "Refreshing…" : "Refresh report"}
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="relative h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]">
          {loading && <span className="absolute inset-0 animate-pulse bg-[#FAF9F6]/60" />}
        </div>
      </header>

      {refreshedAt && !loading && !error && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-[#B8860B] bg-[#111111] p-4 text-sm text-[#FAF9F6] shadow-lg">
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#E6B325] text-[#111111]" aria-hidden="true">
            <Icon n="check" size={12} />
          </span>
          <p className="flex-1">
            <span className="font-bold text-[#E6B325]">
              {groupLabel} report refreshed at {refreshedAt}.
            </span>{" "}
            <span className="text-[#D6D6D6]">Figures below are the latest from your database.</span>
          </p>
          <button type="button" onClick={() => setRefreshedAt(null)} aria-label="Dismiss" className="rounded p-1 text-[#D6D6D6] hover:text-[#E6B325]">
            <Icon n="close" size={14} />
          </button>
        </div>
      )}

      {showFilters && (
        <ReportsFilterBar filters={filters} onChange={setFilters} staffOptions={data?.filterOptions.staff ?? []} rangeError={rangeError} />
      )}
      {!showFilters && rangeError && (
        <p role="alert" className="mb-4 text-sm font-semibold text-red-700">
          {rangeError}
        </p>
      )}

      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800">
          <span>{error}</span>
          <button type="button" className={BTN_INK} onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {!data && loading && !error && (
        <div aria-busy="true" aria-label="Loading reports">
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <SkeletonBlock key={i} className="h-48" />
            ))}
          </div>
          <div className="mb-6 grid gap-6 lg:grid-cols-3">
            <SkeletonBlock className="h-80 lg:col-span-2" />
            <SkeletonBlock className="h-80" />
          </div>
          <div className={cn(REPORT_CARD, "h-64 animate-pulse")} />
        </div>
      )}

      {data && (
        <div className={cn("transition-opacity", loading && "pointer-events-none opacity-50")} aria-busy={loading}>
          <ReportsAnalyticsView data={data} filters={filters} disabled={Boolean(rangeError)} />
        </div>
      )}

      <ReportRecordsTable filters={filters} disabled={Boolean(rangeError)} />
    </div>
  );
}
