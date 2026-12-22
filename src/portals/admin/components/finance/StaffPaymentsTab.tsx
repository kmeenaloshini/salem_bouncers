"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/shared/Modal";
import { formatIstDateTime } from "@/lib/booking-interval";
import {
  FINANCE_PAYMENT_METHODS,
  type AdminFinanceOverviewData,
  type AdminStaffObligationRow,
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

interface StaffPaymentsTabProps {
  data: AdminFinanceOverviewData | null;
  busy: boolean;
  onRunMutation: (url: string, body: unknown, successMessage: string) => Promise<boolean>;
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onRequestCancel: (pending: PendingCancellation) => void;
}

export default function StaffPaymentsTab({
  data,
  busy,
  onRunMutation,
  onRequestConfirm,
  onRequestCancel,
}: StaffPaymentsTabProps) {
  const [filterStaffId, setFilterStaffId] = useState("");
  const [obStaffId, setObStaffId] = useState("");
  const [obBookingId, setObBookingId] = useState("");
  const [obAmount, setObAmount] = useState("");
  const [obDesc, setObDesc] = useState("");
  const [obDueDate, setObDueDate] = useState("");

  const [selectedObligation, setSelectedObligation] = useState<AdminStaffObligationRow | null>(null);
  const [staffPayAmount, setStaffPayAmount] = useState("");
  const [staffPayMethod, setStaffPayMethod] = useState<FinancePaymentMethodValue>("BANK_TRANSFER");
  const [staffPayRef, setStaffPayRef] = useState("");
  const [staffPayDate, setStaffPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [staffPayNotes, setStaffPayNotes] = useState("");

  const obligations = useMemo(() => {
    const list = data?.staffObligations ?? [];
    if (!filterStaffId) return list;
    return list.filter((ob) => ob.staffProfileId === filterStaffId);
  }, [data?.staffObligations, filterStaffId]);

  const selectedStaffOption = data?.staffOptions.find((st) => st.id === obStaffId);
  const selectedBookingOption = data?.bookingOptions.find((bk) => bk.id === obBookingId);

  return (
    <div className="space-y-6">
      <form
        className="card space-y-3 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          const amt = Number(obAmount);
          onRequestConfirm({
            title: "Confirm Amount Owed to Staff",
            description: "Please review this staff payout entry before saving.",
            items: [
              { label: "Staff Member", value: selectedStaffOption?.displayName ?? "Selected staff" },
              {
                label: "Related Booking (Optional)",
                value: selectedBookingOption
                  ? `${selectedBookingOption.referenceNumber} · ${selectedBookingOption.fullName}`
                  : "None",
              },
              { label: "Amount Owed", value: inr(amt) },
              { label: "Description", value: obDesc.trim() },
              ...(obDueDate ? [{ label: "Due Date", value: obDueDate }] : []),
            ],
            confirmLabel: "Save Amount Owed",
            onConfirm: async () => {
              const ok = await onRunMutation(
                "/api/admin/finance/staff/obligations",
                {
                  staffProfileId: obStaffId,
                  bookingId: obBookingId || null,
                  amountInr: amt,
                  description: obDesc.trim(),
                  dueDate: obDueDate || undefined,
                },
                `Amount owed (${inr(amt)}) added for ${selectedStaffOption?.displayName ?? "staff"}.`,
              );
              if (ok) {
                setObAmount("");
                setObDesc("");
                setObDueDate("");
              }
            },
          });
        }}
      >
        <div>
          <h2 className="text-base font-bold">Step 1: Add Amount Owed to Staff</h2>
          <p className="text-stone-600">
            Record what the company owes a staff member for an event shift or salary, then pay it in
            full or in installments below.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label !mt-0" htmlFor="ob-staff">
              Staff member
            </label>
            <select
              id="ob-staff"
              required
              className="input"
              value={obStaffId}
              onChange={(e) => setObStaffId(e.target.value)}
            >
              <option value="">Select staff member…</option>
              {data?.staffOptions.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.displayName} ({st.code}){!st.isActive ? " [Inactive]" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label !mt-0" htmlFor="ob-booking">
              Related Booking (Optional)
            </label>
            <select
              id="ob-booking"
              className="input"
              value={obBookingId}
              onChange={(e) => setObBookingId(e.target.value)}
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
            <label className="label !mt-0" htmlFor="ob-amount">
              Amount owed (INR)
            </label>
            <input
              id="ob-amount"
              type="number"
              min={1}
              required
              className="input"
              placeholder="e.g. 3500"
              value={obAmount}
              onChange={(e) => setObAmount(e.target.value)}
            />
            {selectedStaffOption?.internalSalaryInr != null && (
              <p className="mt-1 text-[11px] text-stone-500">
                Internal salary reference: {inr(selectedStaffOption.internalSalaryInr)} (manual entry)
              </p>
            )}
          </div>
          <div>
            <label className="label !mt-0" htmlFor="ob-due">
              Due date (optional)
            </label>
            <input
              id="ob-due"
              type="date"
              className="input"
              value={obDueDate}
              onChange={(e) => setObDueDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label !mt-0" htmlFor="ob-desc">
              Work / shift description
            </label>
            <input
              id="ob-desc"
              type="text"
              required
              className="input"
              placeholder="e.g. Event shift pay"
              value={obDesc}
              onChange={(e) => setObDesc(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn btn-sm" disabled={busy}>
          Review &amp; Add Amount Owed
        </button>
      </form>

      <div className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Step 2: Staff Balances &amp; Payouts</h3>
            <p className="text-xs text-stone-600">
              Select any row to record a full or partial payout and view past payments.
            </p>
          </div>
          <select
            aria-label="Filter by staff member"
            className="input w-auto text-xs"
            value={filterStaffId}
            onChange={(e) => setFilterStaffId(e.target.value)}
          >
            <option value="">All staff members</option>
            {data?.staffOptions.map((st) => (
              <option key={st.id} value={st.id}>
                {st.displayName} ({st.code})
              </option>
            ))}
          </select>
        </div>

        {obligations.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-stone-50 p-6 text-center text-xs text-stone-500">
            No staff amounts owed recorded yet. Use the form above to add one.
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                {[
                  "Staff Member",
                  "Description",
                  "Related Booking",
                  "Amount Owed",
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
              {obligations.map((ob) => {
                const status = derivePaymentStatus({
                  totalDue: ob.amountInr,
                  paid: ob.activePaidInr,
                });
                return (
                  <tr key={ob.id}>
                    <td className="td font-semibold">
                      {ob.staffName} ({ob.staffCode})
                      {!ob.staffIsActive && <span className="ml-1 text-stone-500">[Inactive]</span>}
                    </td>
                    <td className="td">{ob.description}</td>
                    <td className="td">{ob.bookingReference ?? "—"}</td>
                    <td className="td font-semibold">{inr(ob.amountInr)}</td>
                    <td className="td font-semibold text-green-700">{inr(ob.activePaidInr)}</td>
                    <td className="td font-semibold">{inr(ob.outstandingInr)}</td>
                    <td className="td">
                      <PaymentStatusBadge status={status} />
                    </td>
                    <td className="td">
                      <button
                        type="button"
                        className="btn-o btn-sm"
                        onClick={() => {
                          setSelectedObligation(ob);
                          setStaffPayAmount(ob.outstandingInr > 0 ? String(ob.outstandingInr) : "");
                          setStaffPayRef("");
                          setStaffPayNotes("");
                        }}
                      >
                        {ob.outstandingInr > 0 ? "Record Payment" : "View History"}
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
        open={Boolean(selectedObligation)}
        onClose={() => !busy && setSelectedObligation(null)}
        title={
          selectedObligation
            ? `Staff Payment · ${selectedObligation.staffName}`
            : "Staff Payment"
        }
      >
        {selectedObligation && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-stone-50 p-3">
              <div>
                <span className="block text-[11px] text-stone-500">Amount Owed</span>
                <strong>{inr(selectedObligation.amountInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Amount Paid</span>
                <strong className="text-green-700">{inr(selectedObligation.activePaidInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Remaining</span>
                <strong>{inr(selectedObligation.outstandingInr)}</strong>
              </div>
            </div>

            {selectedObligation.outstandingInr > 0 && (
              <form
                className="space-y-3 border-t pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(staffPayAmount);
                  onRequestConfirm({
                    title: "Confirm Staff Payment",
                    description: "Verify the staff payout details before recording.",
                    items: [
                      { label: "Staff Member", value: selectedObligation.staffName },
                      { label: "Description", value: selectedObligation.description },
                      { label: "Payment Amount", value: inr(amt) },
                      { label: "Payment Method", value: formatPaymentMethod(staffPayMethod) },
                      { label: "Payment Date", value: staffPayDate },
                      {
                        label: "Remaining After Payment",
                        value: inr(Math.max(0, selectedObligation.outstandingInr - amt)),
                      },
                    ],
                    confirmLabel: "Save Staff Payment",
                    onConfirm: async () => {
                      const ok = await onRunMutation(
                        "/api/admin/finance/staff/payments",
                        {
                          obligationId: selectedObligation.id,
                          amountInr: amt,
                          paymentMethod: staffPayMethod,
                          referenceCode: staffPayRef.trim() || undefined,
                          paidAt: staffPayDate,
                          notes: staffPayNotes.trim() || undefined,
                          idempotencyKey: makeIdempotencyKey("stfpay"),
                        },
                        `Staff payment of ${inr(amt)} recorded for ${selectedObligation.staffName}.`,
                      );
                      if (ok) setSelectedObligation(null);
                    },
                  });
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold">Record Full or Partial Payment</h4>
                  <button
                    type="button"
                    className="btn-o btn-sm"
                    onClick={() => setStaffPayAmount(String(selectedObligation.outstandingInr))}
                  >
                    Pay Full Remaining ({inr(selectedObligation.outstandingInr)})
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="label !mt-0" htmlFor="stf-pay-amt">
                      Amount (INR)
                    </label>
                    <input
                      id="stf-pay-amt"
                      type="number"
                      min={1}
                      max={selectedObligation.outstandingInr}
                      required
                      className="input"
                      placeholder="Amount"
                      value={staffPayAmount}
                      onChange={(e) => setStaffPayAmount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label !mt-0" htmlFor="stf-pay-method">
                      Payment method
                    </label>
                    <select
                      id="stf-pay-method"
                      className="input"
                      value={staffPayMethod}
                      onChange={(e) => setStaffPayMethod(e.target.value as FinancePaymentMethodValue)}
                    >
                      {FINANCE_PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {formatPaymentMethod(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label !mt-0" htmlFor="stf-pay-date">
                      Payment date
                    </label>
                    <input
                      id="stf-pay-date"
                      type="date"
                      required
                      className="input"
                      value={staffPayDate}
                      onChange={(e) => setStaffPayDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label !mt-0" htmlFor="stf-pay-ref">
                      Reference # (optional)
                    </label>
                    <input
                      id="stf-pay-ref"
                      type="text"
                      className="input"
                      placeholder="Transaction #"
                      value={staffPayRef}
                      onChange={(e) => setStaffPayRef(e.target.value)}
                    />
                  </div>
                </div>
                <input
                  type="text"
                  className="input"
                  placeholder="Notes (optional)"
                  value={staffPayNotes}
                  onChange={(e) => setStaffPayNotes(e.target.value)}
                />
                <button type="submit" className="btn btn-sm" disabled={busy}>
                  Review &amp; Save Payment
                </button>
              </form>
            )}

            <div className="space-y-1.5 border-t pt-3">
              <h4 className="font-bold">Payment History ({selectedObligation.payments.length})</h4>
              {selectedObligation.payments.length === 0 ? (
                <p className="text-stone-500">No payments recorded for this entry yet.</p>
              ) : (
                selectedObligation.payments.map((p) => (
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
                            title: "Cancel Staff Payment",
                            summary: `${selectedObligation.staffName} · ${inr(p.amountInr)} (${formatPaymentMethod(p.paymentMethod)})`,
                            onConfirm: async (reason) => {
                              const ok = await onRunMutation(
                                `/api/admin/finance/staff/payments/${encodeURIComponent(p.id)}/reverse`,
                                { reason },
                                `Staff payment of ${inr(p.amountInr)} cancelled with audit trail.`,
                              );
                              if (ok) setSelectedObligation(null);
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
