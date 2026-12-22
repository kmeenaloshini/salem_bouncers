"use client";

import { useCallback, useEffect, useState } from "react";
import Tabs from "@/components/shared/Tabs";
import BouncerCommissionsTab from "@/portals/admin/components/finance/BouncerCommissionsTab";
import CustomerPaymentsTab from "@/portals/admin/components/finance/CustomerPaymentsTab";
import {
  CancelEntryModal,
  ConfirmActionModal,
  type PendingCancellation,
  type PendingConfirmation,
} from "@/portals/admin/components/finance/finance-ui-helpers";
import PaymentHistoryTab from "@/portals/admin/components/finance/PaymentHistoryTab";
import StaffPaymentsTab from "@/portals/admin/components/finance/StaffPaymentsTab";
import type { AdminFinanceOverviewData } from "@/types/finance-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { inr } from "@/utils/format";

const FINANCE_TABS = [
  "Customer Payments",
  "Staff Payments",
  "Bouncer Commissions",
  "Payment History",
];

export default function FinancePage() {
  const [tab, setTab] = useState(0);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [data, setData] = useState<AdminFinanceOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [pendingCancel, setPendingCancel] = useState<PendingCancellation | null>(null);

  const loadFinance = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      try {
        const res = await fetch(`/api/admin/finance?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const json = (await res.json()) as ApiResponse<AdminFinanceOverviewData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load finance data.");
        }
        setData(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load finance data.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [fromDate, toDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadFinance(controller.signal);
    return () => controller.abort();
  }, [loadFinance]);

  const runMutation = async (url: string, body: unknown, successMessage: string) => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as ApiResponse<unknown>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Operation failed.");
      }
      setFeedback(successMessage);
      await loadFinance();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const s = data?.summary;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl">Finance &amp; Commissions</h1>
          <p className="text-xs text-stone-600">
            Manage customer booking payments, staff payouts, bouncer commissions, and complete
            payment history in INR.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="From date"
            className="input"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <input
            type="date"
            aria-label="To date"
            className="input"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              className="btn-o btn-sm"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
            >
              Clear dates
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p role="status" className="mb-4 rounded-lg bg-green-100 px-3 py-2 text-xs font-medium text-green-800">
          {feedback}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
          {error}
        </p>
      )}

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card border-l-4 border-stone-400">
          <p className="text-xs text-stone-500">Quoted Estimates (Info Only)</p>
          <p className="font-display text-2xl">{loading && !data ? "—" : inr(s?.quotedTotalInr ?? 0)}</p>
          <p className="mt-1 text-[11px] text-stone-500">
            Confirmed amount due: {inr(s?.establishedReceivablesInr ?? 0)}
          </p>
        </div>
        <div className="card border-l-4 border-green-600">
          <p className="text-xs text-stone-500">Customer Paid (Net)</p>
          <p className="font-display text-2xl">
            {loading && !data ? "—" : inr(s?.customerReceiptsNetInr ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            Remaining from customers: {inr(s?.customerOutstandingInr ?? 0)}
          </p>
        </div>
        <div className="card border-l-4 border-brand">
          <p className="text-xs text-stone-500">Staff Paid (Net)</p>
          <p className="font-display text-2xl">{loading && !data ? "—" : inr(s?.staffPaymentsNetInr ?? 0)}</p>
          <p className="mt-1 text-[11px] text-stone-500">
            Owed: {inr(s?.staffObligationsInr ?? 0)} · Remaining: {inr(s?.staffOutstandingInr ?? 0)}
          </p>
        </div>
        <div className="card border-l-4 border-neutral-800">
          <p className="text-xs text-stone-500">Commission Earned</p>
          <p className="font-display text-2xl">
            {loading && !data ? "—" : inr(s?.commissionEarnedInr ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            Paid: {inr(s?.commissionPaidNetInr ?? 0)} · Remaining: {inr(s?.commissionOutstandingInr ?? 0)}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <Tabs tabs={FINANCE_TABS} active={tab} onChange={setTab} />
      </div>

      {tab === 0 && (
        <CustomerPaymentsTab
          bookings={data?.bookings ?? []}
          busy={busy}
          onRunMutation={runMutation}
          onRequestConfirm={setPendingConfirm}
          onRequestCancel={setPendingCancel}
        />
      )}

      {tab === 1 && (
        <StaffPaymentsTab
          data={data}
          busy={busy}
          onRunMutation={runMutation}
          onRequestConfirm={setPendingConfirm}
          onRequestCancel={setPendingCancel}
        />
      )}

      {tab === 2 && (
        <BouncerCommissionsTab
          data={data}
          busy={busy}
          onRunMutation={runMutation}
          onRequestConfirm={setPendingConfirm}
          onRequestCancel={setPendingCancel}
        />
      )}

      {tab === 3 && (
        <PaymentHistoryTab
          data={data}
          busy={busy}
          onRunMutation={runMutation}
          onRequestCancel={setPendingCancel}
        />
      )}

      <ConfirmActionModal
        pending={pendingConfirm}
        busy={busy}
        onClose={() => setPendingConfirm(null)}
      />

      <CancelEntryModal
        pending={pendingCancel}
        busy={busy}
        onClose={() => setPendingCancel(null)}
      />
    </>
  );
}
