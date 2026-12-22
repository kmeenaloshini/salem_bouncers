"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AdminReportResult, AdminReportType } from "@/types/finance-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { inr } from "@/utils/format";
import { BTN_GOLD, BTN_INK, FIELD, Icon, StatusPill } from "../bookings/bookingUi";
import type { ReportFilterState } from "./ReportsFilterBar";
import { RIcon } from "./report-icons";
import { REPORT_CARD, buildReportParams } from "./report-utils";

const REPORT_OPTIONS: { value: AdminReportType; label: string; applies: string }[] = [
  { value: "receipts", label: "Revenue – customer receipts", applies: "Date = payment date. Staff, booking status, payment status and method filters apply." },
  { value: "booking-finance", label: "Bookings – financial detail", applies: "Date follows the booking-date setting. Staff, booking status and payment status filters apply." },
  { value: "staff-payments", label: "Staff payments", applies: "Date = payment date. Staff and payment method filters apply." },
  { value: "commissions", label: "Commission records", applies: "Date = record created. Staff filter applies." },
  { value: "outstanding", label: "Outstanding balances", applies: "Current balances (date range not applied). Staff filter applies; cancelled bookings are excluded." },
  { value: "period-summary", label: "Period summary", applies: "Date = payment / record date. Staff, status and method filters apply where relevant." },
];

export default function ReportRecordsTable({ filters, disabled }: { filters: ReportFilterState; disabled: boolean }) {
  const [type, setType] = useState<AdminReportType>("receipts");
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<AdminReportResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterKey = JSON.stringify(filters);
  // Any filter change returns to the first page.
  useEffect(() => setPage(1), [filterKey, type]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (disabled) return;
      setLoading(true);
      setError(null);
      try {
        const params = buildReportParams(filters, type, { page: String(page), pageSize: "25" });
        const res = await fetch(`/api/admin/reports?${params.toString()}`, { cache: "no-store", signal });
        const json = (await res.json()) as ApiResponse<AdminReportResult>;
        if (!res.ok || !json.success) throw new Error(!json.success ? json.error.message : "Failed to load records.");
        setReport(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load records.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey, type, page, disabled],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const csvUrl = useMemo(
    () => `/api/admin/reports?${buildReportParams(filters, type, { format: "csv" }).toString()}`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey, type],
  );
  const current = REPORT_OPTIONS.find((o) => o.value === type)!;

  return (
    <section id="rpt-records" className="mb-6 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#E6B325] shadow-md shadow-[#111111]/20 ring-1 ring-[#E6B325]/40">
            <RIcon n="list" />
          </span>
          <div className="min-w-0">
            <h2 className="text-2xl text-[#111111]">Detailed records</h2>
            <p className="mt-0.5 max-w-3xl text-sm text-[#292929]/80">{current.applies}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className={cn(FIELD, "!w-auto cursor-pointer")} aria-label="Record type" value={type} onChange={(e) => setType(e.target.value as AdminReportType)}>
            {REPORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <a href={csvUrl} download={`salem-bouncers-${type}.csv`} className={cn(BTN_GOLD, "whitespace-nowrap shadow-lg shadow-[#B8860B]/25")}>
            <Icon n="report" />
            Export CSV
          </a>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-100 p-3 text-sm font-medium text-red-800">
          <span>{error}</span>
          <button type="button" className={BTN_INK} onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {report && (
        <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(report.totals).map(([key, val]) => (
            <div key={key} className="rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B8860B]/50 hover:shadow-md">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#292929]/70">{key.replace(/([A-Z])/g, " $1").toLowerCase()}</p>
              <p className="mt-1.5 font-display text-2xl tabular-nums text-[#B8860B]">{inr(val)}</p>
            </div>
          ))}
        </div>
      )}

      <div className={cn(REPORT_CARD, "overflow-hidden transition-opacity", loading && report && "opacity-60")} aria-busy={loading}>
        {loading && !report ? (
          <p className="animate-pulse py-10 text-center text-sm text-[#292929]">Loading records…</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#292929]">No records match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#E6B325] bg-[#111111] text-[#D6D6D6]">
                  {report.columns.map((c) => (
                    <th key={c.key} scope="col" className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, idx) => (
                  <tr key={idx} className={cn("border-b border-[#D6D6D6]/70 transition-colors last:border-b-0 hover:bg-[#E6B325]/10", idx % 2 === 1 ? "bg-[#FAF9F6]" : "bg-white")}>
                    {report.columns.map((c) => {
                      const val = row[c.key];
                      if (type === "booking-finance" && c.key === "status" && val) {
                        return (
                          <td key={c.key} className="whitespace-nowrap px-5 py-3">
                            <StatusPill status={String(val)} />
                          </td>
                        );
                      }
                      const formatted =
                        val === null || val === undefined || val === ""
                          ? "—"
                          : c.key.endsWith("Inr") && typeof val === "number"
                            ? inr(val)
                            : String(val);
                      return (
                        <td key={c.key} className="whitespace-nowrap px-5 py-3 tabular-nums text-[#292929]">
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {report && report.pagination.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6D6D6] bg-[#FAF9F6] px-5 py-3 text-sm text-[#292929]">
            <span>
              Page <b className="text-[#111111]">{report.pagination.page}</b> of {report.pagination.totalPages} ({report.pagination.total} records)
            </span>
            <div className="flex gap-2">
              <button type="button" className={BTN_INK} disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </button>
              <button type="button" className={BTN_INK} disabled={page >= report.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
