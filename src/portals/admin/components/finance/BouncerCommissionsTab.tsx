"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/shared/Modal";
import { formatIstDateTime } from "@/lib/booking-interval";
import { computeCommissionInr } from "@/lib/finance-math";
import {
  FINANCE_PAYMENT_METHODS,
  type AdminCommissionRecordRow,
  type AdminFinanceOverviewData,
  type FinancePaymentMethodValue,
} from "@/types/finance-api";
import { inr } from "@/utils/format";
import {
  derivePaymentStatus,
  displayAdminName,
  formatPaymentMethod,
  makeIdempotencyKey,
  PaymentStatusBadge,
  type PendingCancellation,
  type PendingConfirmation,
} from "./finance-ui-helpers";

interface BouncerCommissionsTabProps {
  data: AdminFinanceOverviewData | null;
  busy: boolean;
  onRunMutation: (url: string, body: unknown, successMessage: string) => Promise<boolean>;
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onRequestCancel: (pending: PendingCancellation) => void;
}

export default function BouncerCommissionsTab({
  data,
  busy,
  onRunMutation,
  onRequestConfirm,
  onRequestCancel,
}: BouncerCommissionsTabProps) {
  const [commPct, setCommPct] = useState("");
  const [commPctNotes, setCommPctNotes] = useState("");

  const [commStaffId, setCommStaffId] = useState("");
  const [commBookingId, setCommBookingId] = useState("");
  const [commEarningBasis, setCommEarningBasis] = useState("");
  const [commNotes, setCommNotes] = useState("");

  const [selectedCommission, setSelectedCommission] = useState<AdminCommissionRecordRow | null>(null);
  const [commPayAmount, setCommPayAmount] = useState("");
  const [commPayMethod, setCommPayMethod] = useState<FinancePaymentMethodValue>("CASH");
  const [commPayRef, setCommPayRef] = useState("");
  const [commPayDate, setCommPayDate] = useState(() => new Date().toISOString().slice(0, 10));

  const selectedStaff = useMemo(
    () => data?.staffOptions.find((st) => st.id === commStaffId) ?? null,
    [data?.staffOptions, commStaffId],
  );
  const selectedBooking = useMemo(
    () => data?.bookingOptions.find((bk) => bk.id === commBookingId) ?? null,
    [data?.bookingOptions, commBookingId],
  );

  const globalRate = data?.currentGlobalCommissionSetting?.percentage ?? null;
  const effectiveRateInfo = useMemo(() => {
    if (!selectedStaff) {
      return globalRate !== null
        ? { rate: globalRate, source: "Default global rate" }
        : { rate: null, source: "Not configured" };
    }
    if (selectedStaff.commissionPercentOverride !== null) {
      return { rate: selectedStaff.commissionPercentOverride, source: "Bouncer individual override" };
    }
    if (globalRate !== null) {
      return { rate: globalRate, source: "Default global rate" };
    }
    return { rate: null, source: "No rate configured" };
  }, [selectedStaff, globalRate]);

  const parsedEarnings = Number(commEarningBasis);
  const hasValidEarnings = Number.isInteger(parsedEarnings) && parsedEarnings >= 1;
  const previewCommission =
    hasValidEarnings && effectiveRateInfo.rate !== null
      ? computeCommissionInr(parsedEarnings, effectiveRateInfo.rate)
      : null;

  const missingRateForSelectedBouncer = Boolean(selectedStaff && effectiveRateInfo.rate === null);
  const noRateAtAll = !selectedStaff && globalRate === null;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Default Commission Percentage */}
        <form
          className="card space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const pct = Number(commPct);
            onRequestConfirm({
              title: "Confirm Default Commission Rate",
              description:
                "Updating the default rate applies only to future commission entries. Historical commission records will remain unchanged.",
              items: [
                {
                  label: "Current Default Rate",
                  value: globalRate !== null ? `${globalRate}%` : "Not configured",
                },
                { label: "New Default Rate", value: `${pct}%` },
                ...(commPctNotes.trim() ? [{ label: "Note", value: commPctNotes.trim() }] : []),
              ],
              confirmLabel: "Save Default Rate",
              onConfirm: async () => {
                const ok = await onRunMutation(
                  "/api/admin/finance/commissions/settings",
                  {
                    percentage: pct,
                    notes: commPctNotes.trim() || undefined,
                  },
                  `Default commission rate updated to ${pct}% (historical entries preserved).`,
                );
                if (ok) {
                  setCommPct("");
                  setCommPctNotes("");
                }
              },
            });
          }}
        >
          <div>
            <h2 className="text-base font-bold">Default Commission Percentage</h2>
            <p className="text-stone-600">
              Current default rate:{" "}
              <strong>{globalRate !== null ? `${globalRate}%` : "Not configured"}</strong>. A
              bouncer&apos;s individual override rate always takes priority over this default rate.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className="label !mt-0" htmlFor="comm-global-pct">
                New default rate (%)
              </label>
              <input
                id="comm-global-pct"
                type="number"
                step="0.01"
                min={0.01}
                max={100}
                required
                className="input"
                placeholder="e.g. 15"
                value={commPct}
                onChange={(e) => setCommPct(e.target.value)}
              />
            </div>
            <div>
              <label className="label !mt-0" htmlFor="comm-global-notes">
                Reason / note (optional)
              </label>
              <input
                id="comm-global-notes"
                type="text"
                className="input"
                placeholder="e.g. Standard 2027 rate"
                value={commPctNotes}
                onChange={(e) => setCommPctNotes(e.target.value)}
              />
            </div>
          </div>
          <p className="text-[11px] text-stone-500">
            Past commission records never change when you update this rate.
          </p>
          <button type="submit" className="btn btn-sm" disabled={busy}>
            Review &amp; Save Rate
          </button>
        </form>

        {/* Add Commission (Guided Calculator) */}
        <form
          className="card space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedStaff || effectiveRateInfo.rate === null || previewCommission === null) return;
            onRequestConfirm({
              title: "Confirm Commission Entry",
              description: "Review the calculated commission before saving it to Bouncer Earnings.",
              items: [
                { label: "Bouncer", value: `${selectedStaff.displayName} (${selectedStaff.code})` },
                {
                  label: "Related Booking (Optional)",
                  value: selectedBooking
                    ? `${selectedBooking.referenceNumber} · ${selectedBooking.fullName}`
                    : "None",
                },
                { label: "Verified Bouncer Earnings", value: inr(parsedEarnings) },
                {
                  label: "Applicable Rate",
                  value: `${effectiveRateInfo.rate}% (${effectiveRateInfo.source})`,
                },
                { label: "Calculated Commission Due", value: inr(previewCommission) },
              ],
              confirmLabel: "Add Commission",
              onConfirm: async () => {
                const ok = await onRunMutation(
                  "/api/admin/finance/commissions/records",
                  {
                    staffProfileId: commStaffId,
                    bookingId: commBookingId || null,
                    earningBasisInr: parsedEarnings,
                    notes: commNotes.trim() || undefined,
                  },
                  `Commission of ${inr(previewCommission)} added for ${selectedStaff.displayName}.`,
                );
                if (ok) {
                  setCommEarningBasis("");
                  setCommNotes("");
                }
              },
            });
          }}
        >
          <div>
            <h2 className="text-base font-bold">Add Commission</h2>
            <p className="text-stone-600">
              Select a bouncer and enter their verified actual earnings to calculate and save the
              commission owed to the company.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className="label !mt-0" htmlFor="comm-staff">
                Bouncer
              </label>
              <select
                id="comm-staff"
                required
                className="input"
                value={commStaffId}
                onChange={(e) => setCommStaffId(e.target.value)}
              >
                <option value="">Select bouncer…</option>
                {data?.staffOptions.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.displayName} (
                    {st.commissionPercentOverride !== null
                      ? `Individual: ${st.commissionPercentOverride}%`
                      : globalRate !== null
                        ? `Default: ${globalRate}%`
                        : "No rate"}
                    )
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label !mt-0" htmlFor="comm-booking">
                Related Booking (Optional)
              </label>
              <select
                id="comm-booking"
                className="input"
                value={commBookingId}
                onChange={(e) => setCommBookingId(e.target.value)}
              >
                <option value="">None</option>
                {data?.bookingOptions.map((bk) => (
                  <option key={bk.id} value={bk.id}>
                    {bk.referenceNumber} · {bk.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label !mt-0" htmlFor="comm-earnings">
                Verified bouncer earnings (INR)
              </label>
              <input
                id="comm-earnings"
                type="number"
                min={1}
                required
                className="input"
                placeholder="e.g. 5000"
                value={commEarningBasis}
                onChange={(e) => setCommEarningBasis(e.target.value)}
              />
            </div>
            <div>
              <label className="label !mt-0" htmlFor="comm-notes">
                Notes (optional)
              </label>
              <input
                id="comm-notes"
                type="text"
                className="input"
                placeholder="Optional note"
                value={commNotes}
                onChange={(e) => setCommNotes(e.target.value)}
              />
            </div>
          </div>

          {(missingRateForSelectedBouncer || noRateAtAll) && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
              No commission rate is configured{" "}
              {selectedStaff ? `for ${selectedStaff.displayName} or globally` : "yet"}. Set a Default
              Commission Percentage on the left before adding a commission.
            </div>
          )}

          {selectedStaff && effectiveRateInfo.rate !== null && (
            <div className="rounded-lg border bg-stone-50 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-stone-600">
                  Applicable Rate: <strong>{effectiveRateInfo.rate}%</strong> ({effectiveRateInfo.source})
                </span>
                <span className="font-semibold text-neutral-900">
                  Calculated Commission:{" "}
                  {previewCommission !== null ? inr(previewCommission) : "Enter verified earnings"}
                </span>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-sm"
            disabled={busy || effectiveRateInfo.rate === null}
          >
            Review &amp; Add Commission
          </button>
        </form>
      </div>

      {/* Rate History */}
      <div className="card overflow-x-auto">
        <h3 className="mb-1 text-base font-bold">Commission Rate History</h3>
        <p className="mb-3 text-xs text-stone-600">
          Every change to the default commission percentage is logged below. Past commission entries
          always retain the rate that was active when they were created.
        </p>
        {(data?.commissionSettingHistory.length ?? 0) === 0 ? (
          <p className="py-4 text-center text-xs text-stone-500">
            No default commission rate changes recorded yet.
          </p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                {["Rate (%)", "Effective Date (IST)", "Changed By (Admin Name)", "Notes"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.commissionSettingHistory.map((cs) => (
                <tr key={cs.id}>
                  <td className="td font-bold">{cs.percentage}%</td>
                  <td className="td">{formatIstDateTime(new Date(cs.createdAt))}</td>
                  <td className="td">{displayAdminName(cs.changedByName, cs.changedBy)}</td>
                  <td className="td text-stone-600">{cs.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Bouncer Earnings Table */}
      <div className="card overflow-x-auto">
        <h3 className="mb-1 text-base font-bold">Bouncer Earnings</h3>
        <p className="mb-3 text-xs text-stone-600">
          Track verified bouncer earnings, commission earned, payments received from bouncers, and
          remaining unpaid commission.
        </p>
        {(data?.commissionRecords.length ?? 0) === 0 ? (
          <div className="rounded-lg border border-dashed bg-stone-50 p-6 text-center text-xs text-stone-500">
            No commission entries recorded yet. Use the &ldquo;Add Commission&rdquo; form above to
            record one.
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                {[
                  "Bouncer",
                  "Related Booking",
                  "Verified Earnings",
                  "Rate (%)",
                  "Commission Earned",
                  "Amount Paid",
                  "Remaining",
                  "Status",
                  "",
                ].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.commissionRecords.map((cr) => {
                const status = derivePaymentStatus({
                  totalDue: cr.commissionAmountInr,
                  paid: cr.activePaidInr,
                  isCancelled: Boolean(cr.reversedAt),
                });
                return (
                  <tr key={cr.id} className={cr.reversedAt ? "opacity-65" : undefined}>
                    <td className="td font-semibold">
                      {cr.staffName} ({cr.staffCode})
                    </td>
                    <td className="td">{cr.bookingReference ?? "—"}</td>
                    <td className="td">{inr(cr.earningBasisInr)}</td>
                    <td className="td">{cr.commissionPercent}%</td>
                    <td className="td font-semibold">{inr(cr.commissionAmountInr)}</td>
                    <td className="td font-semibold text-green-700">{inr(cr.activePaidInr)}</td>
                    <td className="td font-semibold">{inr(cr.outstandingInr)}</td>
                    <td className="td">
                      <PaymentStatusBadge status={status} />
                    </td>
                    <td className="td">
                      <button
                        type="button"
                        className="btn-o btn-sm"
                        onClick={() => {
                          setSelectedCommission(cr);
                          setCommPayAmount(cr.outstandingInr > 0 ? String(cr.outstandingInr) : "");
                          setCommPayRef("");
                        }}
                      >
                        {!cr.reversedAt && cr.outstandingInr > 0 ? "Record Payment" : "View / Manage"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        open={Boolean(selectedCommission)}
        onClose={() => !busy && setSelectedCommission(null)}
        title={
          selectedCommission
            ? `Commission · ${selectedCommission.staffName}`
            : "Commission Details"
        }
      >
        {selectedCommission && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-stone-50 p-3 sm:grid-cols-4">
              <div>
                <span className="block text-[11px] text-stone-500">Verified Earnings</span>
                <strong>{inr(selectedCommission.earningBasisInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">
                  Commission ({selectedCommission.commissionPercent}%)
                </span>
                <strong>{inr(selectedCommission.commissionAmountInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Amount Paid</span>
                <strong className="text-green-700">{inr(selectedCommission.activePaidInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Remaining</span>
                <strong>{inr(selectedCommission.outstandingInr)}</strong>
              </div>
            </div>

            {selectedCommission.reversedAt ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
                <p className="font-semibold">
                  Cancelled on {formatIstDateTime(new Date(selectedCommission.reversedAt))} by{" "}
                  {displayAdminName(selectedCommission.reversedByName, selectedCommission.reversedBy)}
                </p>
                <p className="mt-0.5">Reason: {selectedCommission.reversalReason}</p>
              </div>
            ) : (
              <>
                {selectedCommission.outstandingInr > 0 && (
                  <form
                    className="space-y-3 border-t pt-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amt = Number(commPayAmount);
                      onRequestConfirm({
                        title: "Confirm Commission Payment",
                        description: "Verify the commission payment details before saving.",
                        items: [
                          { label: "Bouncer", value: selectedCommission.staffName },
                          { label: "Payment Amount", value: inr(amt) },
                          { label: "Payment Method", value: formatPaymentMethod(commPayMethod) },
                          { label: "Payment Date", value: commPayDate },
                          {
                            label: "Remaining Unpaid After Payment",
                            value: inr(Math.max(0, selectedCommission.outstandingInr - amt)),
                          },
                        ],
                        confirmLabel: "Save Commission Payment",
                        onConfirm: async () => {
                          const ok = await onRunMutation(
                            "/api/admin/finance/commissions/payments",
                            {
                              commissionRecordId: selectedCommission.id,
                              amountInr: amt,
                              paymentMethod: commPayMethod,
                              referenceCode: commPayRef.trim() || undefined,
                              paidAt: commPayDate,
                              idempotencyKey: makeIdempotencyKey("cmpay"),
                            },
                            `Commission payment of ${inr(amt)} recorded.`,
                          );
                          if (ok) setSelectedCommission(null);
                        },
                      });
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold">Record Payment</h4>
                      <button
                        type="button"
                        className="btn-o btn-sm"
                        onClick={() => setCommPayAmount(String(selectedCommission.outstandingInr))}
                      >
                        Pay Full Remaining ({inr(selectedCommission.outstandingInr)})
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <label className="label !mt-0" htmlFor="cmp-amt">
                          Amount (INR)
                        </label>
                        <input
                          id="cmp-amt"
                          type="number"
                          min={1}
                          max={selectedCommission.outstandingInr}
                          required
                          className="input"
                          placeholder="Amount"
                          value={commPayAmount}
                          onChange={(e) => setCommPayAmount(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="label !mt-0" htmlFor="cmp-method">
                          Payment method
                        </label>
                        <select
                          id="cmp-method"
                          className="input"
                          value={commPayMethod}
                          onChange={(e) => setCommPayMethod(e.target.value as FinancePaymentMethodValue)}
                        >
                          {FINANCE_PAYMENT_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {formatPaymentMethod(m)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label !mt-0" htmlFor="cmp-date">
                          Payment date
                        </label>
                        <input
                          id="cmp-date"
                          type="date"
                          required
                          className="input"
                          value={commPayDate}
                          onChange={(e) => setCommPayDate(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="label !mt-0" htmlFor="cmp-ref">
                          Reference # (optional)
                        </label>
                        <input
                          id="cmp-ref"
                          type="text"
                          className="input"
                          placeholder="Reference #"
                          value={commPayRef}
                          onChange={(e) => setCommPayRef(e.target.value)}
                        />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-sm" disabled={busy}>
                      Review &amp; Record Payment
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="text-stone-500">
                    Recorded by {displayAdminName(selectedCommission.recordedByName, selectedCommission.recordedBy)}
                  </span>
                  <button
                    type="button"
                    className="btn-o btn-sm text-red-700"
                    disabled={busy}
                    onClick={() => {
                      const activePaymentsCount = selectedCommission.payments.filter(
                        (p) => !p.reversedAt,
                      ).length;
                      onRequestCancel({
                        title: "Cancel Commission Entry",
                        summary: `${selectedCommission.staffName} · Commission ${inr(selectedCommission.commissionAmountInr)} (${selectedCommission.commissionPercent}% of ${inr(selectedCommission.earningBasisInr)})`,
                        blockedMessage:
                          activePaymentsCount > 0
                            ? `This commission entry has ${activePaymentsCount} active payment(s) totaling ${inr(selectedCommission.activePaidInr)}. Cancel those active payments below first before cancelling this commission entry.`
                            : undefined,
                        onConfirm: async (reason) => {
                          const ok = await onRunMutation(
                            `/api/admin/finance/commissions/records/${encodeURIComponent(selectedCommission.id)}/reverse`,
                            { reason },
                            `Commission entry of ${inr(selectedCommission.commissionAmountInr)} cancelled with audit trail.`,
                          );
                          if (ok) setSelectedCommission(null);
                        },
                      });
                    }}
                  >
                    Cancel Commission Entry
                  </button>
                </div>
              </>
            )}

            <div className="space-y-1.5 border-t pt-3">
              <h4 className="font-bold">Commission Payment History ({selectedCommission.payments.length})</h4>
              {selectedCommission.payments.length === 0 ? (
                <p className="text-stone-500">No payments recorded against this commission yet.</p>
              ) : (
                selectedCommission.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded bg-stone-50 p-2"
                  >
                    <div>
                      <p className="font-semibold">
                        {inr(p.amountInr)} · {formatPaymentMethod(p.paymentMethod)}
                        {p.referenceCode ? ` · Ref: ${p.referenceCode}` : ""}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {formatIstDateTime(new Date(p.paidAt))} · Recorded by{" "}
                        {displayAdminName(p.recordedByName, p.recordedBy)}
                      </p>
                      {p.reversedAt && (
                        <p className="text-[11px] font-medium text-red-700">
                          Cancelled by {displayAdminName(p.reversedByName, p.reversedBy)}:{" "}
                          {p.reversalReason}
                        </p>
                      )}
                    </div>
                    {!p.reversedAt ? (
                      <button
                        type="button"
                        className="btn-o btn-sm text-red-700"
                        disabled={busy}
                        onClick={() =>
                          onRequestCancel({
                            title: "Cancel Commission Payment",
                            summary: `${selectedCommission.staffName} · ${inr(p.amountInr)} (${formatPaymentMethod(p.paymentMethod)})`,
                            onConfirm: async (reason) => {
                              const ok = await onRunMutation(
                                `/api/admin/finance/commissions/payments/${encodeURIComponent(p.id)}/reverse`,
                                { reason },
                                `Commission payment of ${inr(p.amountInr)} cancelled with audit trail.`,
                              );
                              if (ok) setSelectedCommission(null);
                            },
                          })
                        }
                      >
                        Cancel Payment
                      </button>
                    ) : (
                      <PaymentStatusBadge status="Cancelled" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
