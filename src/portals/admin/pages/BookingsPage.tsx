"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BOOKING_MODELS,
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
  type BookingStatusValue,
} from "@/lib/booking-constants";
import type { AdminBookingListData, AdminBookingSummary } from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { inr } from "@/utils/format";
import BookingDetailDrawer from "../components/bookings/BookingDetailDrawer";
import { Avatar, BTN_GOLD, BTN_INK, FIELD, Icon, NotifyPill, StatusPill } from "../components/bookings/bookingUi";

/* Palette (Bookings): Gold #E6B325 / #B8860B · Dark #111111 / #292929 · Light #D6D6D6 / #FAF9F6 */

const PAGE_SIZE = 20;

const MODEL_LABEL = (m: string) => (m === "CONSULTANCY" ? "Consultancy" : "Package");

/** Windowed page list: 1 … 4 5 6 … 12 */
function pageWindow(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

export default function BookingsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modelFilter, setModelFilter] = useState("ALL");
  const [notificationFilter, setNotificationFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminBookingListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusCounts, setStatusCounts] = useState<Record<BookingStatusValue, number> | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selected, setSelected] = useState<AdminBookingSummary | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadList = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (modelFilter !== "ALL") params.set("bookingModel", modelFilter);
      if (notificationFilter !== "ALL") params.set("notificationStatus", notificationFilter);

      try {
        const res = await fetch(`/api/admin/bookings?${params.toString()}`, { cache: "no-store", signal });
        const json = (await res.json()) as ApiResponse<AdminBookingListData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load bookings.");
        }
        setData(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load bookings.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, debouncedSearch, statusFilter, modelFilter, notificationFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadList(controller.signal);
    return () => controller.abort();
  }, [loadList, refreshKey]);

  // Per-status chip counts, using the same search / model / notification filters as the list.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const entries = await Promise.all(
          BOOKING_STATUSES.map(async (status) => {
            const params = new URLSearchParams({ page: "1", pageSize: "1", status });
            if (debouncedSearch) params.set("q", debouncedSearch);
            if (modelFilter !== "ALL") params.set("bookingModel", modelFilter);
            if (notificationFilter !== "ALL") params.set("notificationStatus", notificationFilter);
            const res = await fetch(`/api/admin/bookings?${params.toString()}`, {
              cache: "no-store",
              signal: controller.signal,
            });
            const json = (await res.json()) as ApiResponse<AdminBookingListData>;
            if (!res.ok || !json.success) throw new Error("count failed");
            return [status, json.data.pagination.total] as const;
          }),
        );
        setStatusCounts(Object.fromEntries(entries) as Record<BookingStatusValue, number>);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStatusCounts(null); // chips fall back to "—"; the list itself is unaffected
      }
    })();
    return () => controller.abort();
  }, [debouncedSearch, modelFilter, notificationFilter, refreshKey]);

  const closeDrawer = useCallback(() => setSelected(null), []);
  const handleChanged = useCallback((message?: string) => {
    if (message) setNotice(message);
    setRefreshKey((k) => k + 1);
  }, []);

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setModelFilter("ALL");
    setNotificationFilter("ALL");
    setPage(1);
  };

  const items = data?.items ?? [];
  const counts = data?.counts ?? { total: 0, pending: 0, notificationAttention: 0 };
  const pagination = data?.pagination ?? { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 };
  const hasFilters =
    Boolean(debouncedSearch) || statusFilter !== "ALL" || modelFilter !== "ALL" || notificationFilter !== "ALL";
  const from = pagination.total ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
  const to = Math.min(pagination.page * pagination.pageSize, pagination.total);
  const allCount = statusCounts ? BOOKING_STATUSES.reduce((acc, s) => acc + statusCounts[s], 0) : null;
  const firstLoad = loading && !data;

  const chip = (value: string, label: string, count: number | null) => (
    <button
      key={value}
      type="button"
      onClick={() => {
        setStatusFilter(value);
        setPage(1);
      }}
      aria-pressed={statusFilter === value}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]",
        statusFilter === value
          ? "border-[#111111] bg-[#111111] text-[#E6B325]"
          : "border-[#D6D6D6] bg-[#FAF9F6] text-[#292929] hover:border-[#B8860B]",
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 text-xs tabular-nums",
          statusFilter === value ? "bg-[#E6B325] text-[#111111]" : "bg-[#D6D6D6] text-[#292929]",
        )}
      >
        {count ?? "—"}
      </span>
    </button>
  );

  return (
    <div className="-m-4 min-h-full bg-[#FAF9F6] p-4 text-[#111111] md:-m-8 md:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl">Booking Requests</h1>
          <p className="mt-1 text-sm text-[#292929]">
            Review requests, share quotations and track every booking to completion.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl bg-[#111111] px-4 py-2.5 text-[#FAF9F6]">
            <p className="text-xs text-[#D6D6D6]">Total bookings</p>
            <p className="font-display text-2xl tabular-nums leading-none text-[#E6B325]">{firstLoad ? "—" : counts.total}</p>
          </div>
          <div className="rounded-xl border border-[#B8860B] bg-[#E6B325] px-4 py-2.5 text-[#111111]">
            <p className="text-xs">Pending</p>
            <p className="font-display text-2xl tabular-nums leading-none">{firstLoad ? "—" : counts.pending}</p>
          </div>
          <div
            className={cn(
              "rounded-xl border px-4 py-2.5",
              counts.notificationAttention > 0
                ? "border-red-300 bg-red-50 text-red-800"
                : "border-[#D6D6D6] bg-[#FAF9F6] text-[#292929]",
            )}
          >
            <p className="text-xs">Notification alerts</p>
            <p className="font-display text-2xl tabular-nums leading-none">{firstLoad ? "—" : counts.notificationAttention}</p>
          </div>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-xl border border-[#B8860B] bg-[#111111] p-3.5 text-sm text-[#FAF9F6]"
        >
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#E6B325] text-[#111111]">
            <Icon n="check" size={12} />
          </span>
          <p className="flex-1">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
            className="rounded p-1 text-[#D6D6D6] hover:text-[#E6B325]"
          >
            <Icon n="close" size={14} />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <section className="mb-4 rounded-2xl border border-[#D6D6D6] bg-[#FAF9F6] p-4" aria-label="Search and filters">
        <div className="flex flex-col gap-3 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search bookings</span>
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8860B]">
              <Icon n="search" />
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search reference, customer, phone, email or venue"
              className={cn(FIELD, "py-2.5 pl-10")}
            />
          </label>
          <label className="relative lg:w-52">
            <span className="sr-only">Filter by booking model</span>
            <select
              value={modelFilter}
              onChange={(e) => {
                setModelFilter(e.target.value);
                setPage(1);
              }}
              className={cn(FIELD, "cursor-pointer")}
            >
              <option value="ALL">All models</option>
              {BOOKING_MODELS.map((m) => (
                <option key={m} value={m}>
                  {MODEL_LABEL(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="relative lg:w-56">
            <span className="sr-only">Filter by notification status</span>
            <select
              value={notificationFilter}
              onChange={(e) => {
                setNotificationFilter(e.target.value);
                setPage(1);
              }}
              className={cn(FIELD, "cursor-pointer")}
            >
              <option value="ALL">All notifications</option>
              <option value="FAILED">Failed</option>
              <option value="ABANDONED">Abandoned</option>
              <option value="PENDING">Pending</option>
              <option value="SENT">Sent</option>
            </select>
          </label>
          {hasFilters && (
            <button type="button" className={BTN_INK} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by status">
          {chip("ALL", "All", allCount)}
          {BOOKING_STATUSES.map((s) => chip(s, BOOKING_STATUS_LABELS[s], statusCounts ? statusCounts[s] : null))}
        </div>
      </section>

      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800">
          <p>{error}</p>
          <button type="button" className={BTN_INK} onClick={() => void loadList()}>
            Retry
          </button>
        </div>
      )}

      {/* Results */}
      {!error && (
        <section className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-[#FAF9F6]" aria-label="Bookings" aria-busy={loading}>
          {firstLoad ? (
            <div className="space-y-3 p-5" aria-label="Loading bookings">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-[#D6D6D6]/60" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-[#111111] text-[#E6B325]">
                <Icon n="search" size={22} />
              </span>
              <p className="font-semibold">
                {hasFilters ? "No bookings match your filters." : "No booking requests have been received yet."}
              </p>
              {hasFilters && (
                <>
                  <p className="mt-1 text-sm text-[#292929]">Try a different keyword or choose another status.</p>
                  <button type="button" onClick={clearFilters} className={cn(BTN_GOLD, "mt-4")}>
                    Clear filters
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className={cn("transition-opacity", loading && "opacity-60")}>
              {/* Mobile / tablet cards */}
              <ul className="divide-y divide-[#D6D6D6] lg:hidden">
                {items.map((b) => (
                  <li key={b.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={b.fullName} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{b.fullName}</p>
                          <p className="font-mono text-xs font-bold text-[#B8860B]">{b.referenceNumber}</p>
                        </div>
                      </div>
                      <StatusPill status={b.status} />
                    </div>
                    <p className="mt-3 text-sm text-[#292929]">
                      {b.eventType} · {MODEL_LABEL(b.bookingModel)}
                      {b.quotedAmountInr ? ` · ${inr(b.quotedAmountInr)}` : ""}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-[#292929]">
                        <span className="text-[#B8860B]">
                          <Icon n="cal" size={14} />
                        </span>
                        {b.eventDate}
                      </span>
                      <div className="flex items-center gap-2">
                        <NotifyPill status={b.notificationStatus} />
                        <button type="button" onClick={() => setSelected(b)} className={BTN_INK}>
                          <Icon n="eye" size={14} />
                          View
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-[#111111] text-[#D6D6D6]">
                      {["Reference", "Customer", "Event", "Event date", "Quote", "Status", "Notification", ""].map((h, i) => (
                        <th key={i} scope="col" className="whitespace-nowrap px-5 py-3 text-xs font-semibold">
                          {h || <span className="sr-only">Actions</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((b, i) => (
                      <tr
                        key={b.id}
                        className={cn(
                          "border-b border-[#D6D6D6] transition-colors hover:bg-[#D6D6D6]/40",
                          i % 2 === 1 && "bg-[#D6D6D6]/20",
                        )}
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-bold text-[#B8860B]">
                          {b.referenceNumber}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span className="flex items-center gap-3">
                            <Avatar name={b.fullName} />
                            <span>
                              <span className="block font-medium">{b.fullName}</span>
                              <span className="block text-xs text-[#292929]">{b.normalizedPhone}</span>
                            </span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-[#292929]">
                          <span className="block">{b.eventType}</span>
                          <span className="block text-xs">{MODEL_LABEL(b.bookingModel)}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-[#292929]">{b.eventDate}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-[#292929]">
                          {b.quotedAmountInr ? inr(b.quotedAmountInr) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <StatusPill status={b.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <NotifyPill status={b.notificationStatus} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelected(b)}
                            aria-label={`View booking ${b.referenceNumber}`}
                            className={BTN_INK}
                          >
                            <Icon n="eye" size={14} />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col items-center justify-between gap-3 border-t border-[#D6D6D6] px-4 py-3 sm:flex-row md:px-6">
                <p className="text-sm text-[#292929]" aria-live="polite">
                  Showing <b className="tabular-nums text-[#111111]">{from}–{to}</b> of{" "}
                  <b className="tabular-nums text-[#111111]">{pagination.total}</b> bookings
                </p>
                <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={pagination.page <= 1}
                    aria-label="Previous page"
                    className="grid h-9 w-9 place-items-center rounded-lg border border-[#D6D6D6] text-[#111111] transition hover:border-[#B8860B] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon n="left" />
                  </button>
                  {pageWindow(pagination.page, pagination.totalPages).map((n, i) =>
                    n === "gap" ? (
                      <span key={`gap-${i}`} className="px-1 text-[#292929]" aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        aria-current={n === pagination.page ? "page" : undefined}
                        className={cn(
                          "h-9 min-w-9 rounded-lg px-2 text-sm font-semibold tabular-nums transition",
                          n === pagination.page
                            ? "bg-[#E6B325] text-[#111111]"
                            : "border border-[#D6D6D6] text-[#292929] hover:border-[#B8860B]",
                        )}
                      >
                        {n}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={pagination.page >= pagination.totalPages}
                    aria-label="Next page"
                    className="grid h-9 w-9 place-items-center rounded-lg border border-[#D6D6D6] text-[#111111] transition hover:border-[#B8860B] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon n="right" />
                  </button>
                </nav>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Workflow hint */}
      <ol className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs text-[#292929]" aria-label="Booking flow">
        {["Review request", "Check staff availability", "Share quotation", "Confirm", "Assign staff"].map((s, i, a) => (
          <li key={s} className="flex items-center gap-2">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#111111] text-[10px] font-bold text-[#E6B325]">
              {i + 1}
            </span>
            <span>{s}</span>
            {i < a.length - 1 && (
              <span className="text-[#B8860B]" aria-hidden="true">
                →
              </span>
            )}
          </li>
        ))}
      </ol>

      <BookingDetailDrawer summary={selected} onClose={closeDrawer} onChanged={handleChanged} />
    </div>
  );
}
