"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminReportResult } from "@/types/finance-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { Avatar, BTN_INK, StatusPill } from "../bookings/bookingUi";
import type { ReportFilterState } from "./ReportsFilterBar";
import { RIcon } from "./report-icons";
import { REPORT_CARD, buildReportParams, money } from "./report-utils";

type Row = Record<string, string | number | null>;

/**
 * "Recent bookings" card. Reads the newest bookings for the current report filters from the existing
 * booking-wise report endpoint (GET /api/admin/reports?type=booking-finance).
 */
export default function RecentBookingsPanel({ filters, disabled }: { filters: ReportFilterState; disabled: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterKey = JSON.stringify([
    filters.from,
    filters.to,
    filters.dateBasis,
    filters.staffId,
    filters.bookingStatus,
    filters.paymentStatus,
    filters.paymentMethod,
  ]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (disabled) return;
      setLoading(true);
      setError(null);
      try {
        const params = buildReportParams(filters, "booking-finance", { page: "1", pageSize: "5" });
        const res = await fetch(`/api/admin/reports?${params.toString()}`, { cache: "no-store", signal });
        const json = (await res.json()) as ApiResponse<AdminReportResult>;
        if (!res.ok || !json.success) throw new Error(!json.success ? json.error.message : "Failed to load bookings.");
        setRows(json.data.rows);
        setTotal(json.data.pagination.total);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load bookings.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey, disabled],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const num = (v: string | number | null) => (typeof v === "number" ? money(v) : "—");

  return (
    <section className={`${REPORT_CARD} overflow-hidden lg:col-span-2`} aria-busy={loading}>
      <div className="flex items-center justify-between gap-3 border-b border-[#D6D6D6] p-5 md:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#E6B325]">
            <RIcon n="receipt" size={20} />
          </span>
          <div>
            <h2 className="text-xl text-[#111111]">Recent bookings</h2>
            <p className="text-sm text-[#292929]/80">Latest bookings for the selected filters</p>
          </div>
        </div>
        <span className="rounded-full bg-[#111111] px-3 py-1 text-xs font-bold tabular-nums text-[#E6B325] ring-1 ring-[#E6B325]/40" title="Bookings matching the filters">
          {total} total
        </span>
      </div>

      {error ? (
        <div role="alert" className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-100 p-3 text-sm font-medium text-red-800">
          <span>{error}</span>
          <button type="button" className={BTN_INK} onClick={() => void load()}>
            Retry
          </button>
        </div>
      ) : !rows ? (
        <p className="animate-pulse py-10 text-center text-sm text-[#292929]">Loading bookings…</p>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#292929]">No bookings match these filters.</p>
      ) : (
        <div className={cn("transition-opacity", loading && "opacity-60")}>
          <ul className="divide-y divide-[#D6D6D6] md:hidden">
            {rows.map((b) => (
              <li key={String(b.referenceNumber)} className="flex items-start gap-3 p-4">
                <Avatar name={String(b.customerName ?? "")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#111111]">{b.customerName}</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#B8860B]">
                    {b.referenceNumber} · {b.eventDate}
                  </p>
                  <p className="mt-1 text-xs text-[#292929]">
                    Received {num(b.netReceivedInr)} · Outstanding {num(b.outstandingInr)}
                  </p>
                </div>
                <StatusPill status={String(b.status)} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#E6B325] bg-[#111111] text-[#D6D6D6]">
                  {["Booking", "Customer", "Event date", "Status", "Received", "Outstanding"].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-6 py-3 text-[11px] font-bold uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((b, i) => (
                  <tr
                    key={String(b.referenceNumber)}
                    className={cn("border-b border-[#D6D6D6]/70 transition-colors last:border-b-0 hover:bg-[#E6B325]/10", i % 2 === 1 ? "bg-[#FAF9F6]" : "bg-white")}
                  >
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-bold text-[#B8860B]">{b.referenceNumber}</td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-medium text-[#111111]">
                      <span className="inline-flex items-center gap-2.5">
                        <Avatar name={String(b.customerName ?? "")} />
                        {b.customerName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 tabular-nums text-[#292929]">{b.eventDate}</td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <StatusPill status={String(b.status)} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 tabular-nums text-[#292929]">{num(b.netReceivedInr)}</td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-semibold tabular-nums text-[#111111]">{num(b.outstandingInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
