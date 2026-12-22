"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/shared/Modal";
import { formatIstDateTime } from "@/lib/booking-interval";
import {
  FINANCE_PAYMENT_METHODS,
  type AdminBookingFinanceRow,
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

interface CustomerPaymentsTabProps {
  bookings: AdminBookingFinanceRow[];
  busy: boolean;
  onRunMutation: (url: string, body: unknown, successMessage: string) => Promise<boolean>;
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onRequestCancel: (pending: PendingCancellation) => void;
}

export default function CustomerPaymentsTab({
  bookings,
  busy,
  onRunMutation,
  onRequestConfirm,
  onRequestCancel,
}: CustomerPaymentsTabProps) {
  const [filterMode, setFilterMode] = useState<"ALL" | "NEEDS_DUE" | "UNPAID" | "PAID">("ALL");
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingFinanceRow | null>(null);

  const [receivableAmount, setReceivableAmount] = useState("");
  const [receivableNotes, setReceivableNotes] = useState("");

  const [receiptAmount, setReceiptAmount] = useState("");
  const [receiptMethod, setReceiptMethod] = useState<FinancePaymentMethodValue>("UPI");
  const [receiptRef, setReceiptRef] = useState("");
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptNotes, setReceiptNotes] = useState("");

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (filterMode === "NEEDS_DUE") return b.establishedReceivableInr === null;
      if (filterMode === "UNPAID") {
        return b.establishedReceivableInr !== null && (b.outstandingInr ?? 0) > 0;
      }
      if (filterMode === "PAID") {
        return b.establishedReceivableInr !== null && (b.outstandingInr ?? 0) === 0;
      }
      return true;
    });
  }, [bookings, filterMode]);

  const openBookingModal = (b: AdminBookingFinanceRow) => {
    setSelectedBooking(b);
    setReceivableAmount(b.establishedReceivableInr !== null ? String(b.establishedReceivableInr) : "");
    setReceivableNotes(b.establishedReceivableNotes ?? "");
    setReceiptAmount(b.outstandingInr && b.outstandingInr > 0 ? String(b.outstandingInr) : "");
    setReceiptRef("");
    setReceiptNotes("");
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Customer Payments</h2>
            <p className="text-xs text-stone-600">
              Follow two simple steps for each booking: (1) confirm the final amount the customer owes,
              then (2) record each payment received. Quotations are estimates only and never become
              amounts due automatically.
            </p>
          </div>
          <select
            aria-label="Filter bookings by payment status"
            className="input w-auto text-xs"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
          >
            <option value="ALL">All bookings ({bookings.length})</option>
            <option value="NEEDS_DUE">Needs amount due set</option>
            <option value="UNPAID">Has remaining balance</option>
            <option value="PAID">Fully paid</option>
          </select>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-stone-50 p-6 text-center text-xs text-stone-500">
            No bookings match this filter. Try switching the filter above or check back after a new
            booking is created.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  {[
                    "Booking",
                    "Customer",
                    "Event Date",
                    "Quoted Estimate",
                    "Amount Due",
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
                {filteredBookings.map((b) => {
                  const status = derivePaymentStatus({
                    totalDue: b.establishedReceivableInr,
                    paid: b.activeReceivedInr,
                  });
                  return (
                    <tr key={b.bookingId}>
                      <td className="td font-semibold">{b.referenceNumber}</td>
                      <td className="td">{b.fullName}</td>
                      <td className="td">{b.eventDate}</td>
                      <td className="td text-stone-500">
                        {b.quotedAmountInr !== null ? inr(b.quotedAmountInr) : "—"}
                      </td>
                      <td className="td font-semibold">
                        {b.establishedReceivableInr !== null ? inr(b.establishedReceivableInr) : "Not set"}
                      </td>
                      <td className="td font-semibold text-green-700">{inr(b.activeReceivedInr)}</td>
                      <td className="td font-semibold">
                        {b.outstandingInr !== null ? inr(b.outstandingInr) : "—"}
                      </td>
                      <td className="td">
                        <PaymentStatusBadge status={status} />
                      </td>
                      <td className="td">
                        <button
                          type="button"
                          className="btn-o btn-sm"
                          onClick={() => openBookingModal(b)}
                        >
                          {b.establishedReceivableInr === null ? "Set Amount Due" : "Payments"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => !busy && setSelectedBooking(null)}
        title={
          selectedBooking
            ? `Customer Payments · ${selectedBooking.referenceNumber}`
            : "Customer Payments"
        }
      >
        {selectedBooking && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-stone-50 p-3 sm:grid-cols-4">
              <div>
                <span className="block text-[11px] text-stone-500">Quoted Amount</span>
                <strong className="text-stone-700">
                  {selectedBooking.quotedAmountInr !== null
                    ? inr(selectedBooking.quotedAmountInr)
                    : "Not quoted"}
                </strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Amount Due</span>
                <strong>
                  {selectedBooking.establishedReceivableInr !== null
                    ? inr(selectedBooking.establishedReceivableInr)
                    : "Not set"}
                </strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Amount Paid</span>
                <strong className="text-green-700">{inr(selectedBooking.activeReceivedInr)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500">Remaining Balance</span>
                <strong>
                  {selectedBooking.outstandingInr !== null
                    ? inr(selectedBooking.outstandingInr)
                    : "Set due first"}
                </strong>
              </div>
            </div>

            {selectedBooking.establishedReceivableInr === null ? (
              <form
                className="space-y-3 border-t pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(receivableAmount);
                  const quoted = selectedBooking.quotedAmountInr;
                  const exceedsQuotation = quoted !== null && amt > quoted;
                  onRequestConfirm({
                    title: exceedsQuotation ? "Confirm Higher Amount Due" : "Confirm Amount Due",
                    description: exceedsQuotation
                      ? `The entered Amount Due (${inr(amt)}) exceeds the quoted amount (${inr(quoted)}). Continue only if the customer has agreed to this higher amount. The original quotation will remain unchanged.`
                      : "Once confirmed, the amount due is locked for audit accuracy and cannot be silently overwritten.",
                    items: [
                      { label: "Booking", value: `${selectedBooking.referenceNumber} (${selectedBooking.fullName})` },
                      {
                        label: "Original Quoted Amount",
                        value: quoted !== null ? inr(quoted) : "Not quoted",
                      },
                      { label: "Confirmed Amount Due", value: inr(amt) },
                    ],
                    confirmLabel: exceedsQuotation ? "Confirm Higher Amount Due" : "Confirm Amount Due",
                    onConfirm: async () => {
                      const ok = await onRunMutation(
                        `/api/admin/finance/bookings/${encodeURIComponent(selectedBooking.bookingId)}/obligation`,
                        {
                          establishedReceivableInr: amt,
                          notes: receivableNotes.trim() || undefined,
                        },
                        `Confirmed amount due (${inr(amt)}) for ${selectedBooking.referenceNumber}.`,
                      );
                      if (ok) setSelectedBooking(null);
                    },
                  });
                }}
              >
                <div>
                  <h4 className="font-bold">Step 1: Confirm Actual Amount Due</h4>
                  <p className="text-stone-500">
                    Enter the final agreed amount the customer must pay. Quotations do not become due
                    amounts automatically.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="label !mt-0" htmlFor="cust-due-amt">
                      Confirmed amount due (INR)
                    </label>
                    <input
                      id="cust-due-amt"
                      type="number"
                      min={1}
                      required
                      className="input"
                      placeholder="e.g. 25000"
                      value={receivableAmount}
                      onChange={(e) => setReceivableAmount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label !mt-0" htmlFor="cust-due-notes">
                      Notes (optional)
                    </label>
                    <input
                      id="cust-due-notes"
                      type="text"
                      className="input"
                      placeholder="e.g. Agreed package price"
                      value={receivableNotes}
                      onChange={(e) => setReceivableNotes(e.target.value)}
                    />
                  </div>
                </div>
                {selectedBooking.quotedAmountInr !== null && (
                  <button
                    type="button"
                    className="btn-o btn-sm mr-2"
                    onClick={() => setReceivableAmount(String(selectedBooking.quotedAmountInr))}
                  >
                    Use Quoted Estimate ({inr(selectedBooking.quotedAmountInr)})
                  </button>
                )}
                <button type="submit" className="btn btn-sm" disabled={busy}>
                  Review &amp; Confirm Amount Due
                </button>
              </form>
            ) : (
              <p className="border-t pt-3 text-[11px] text-stone-500">
                Amount due confirmed at <strong>{inr(selectedBooking.establishedReceivableInr)}</strong>
                {selectedBooking.establishedReceivableAt
                  ? ` on ${formatIstDateTime(new Date(selectedBooking.establishedReceivableAt))}`
                  : ""}
                . Locked against silent overwrites.
              </p>
            )}

            {selectedBooking.establishedReceivableInr !== null &&
              (selectedBooking.outstandingInr ?? 0) > 0 && (
                <form
                  className="space-y-3 border-t pt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const amt = Number(receiptAmount);
                    onRequestConfirm({
                      title: "Confirm Customer Payment",
                      description: "Please verify these payment details before saving.",
                      items: [
                        { label: "Booking", value: selectedBooking.referenceNumber },
                        { label: "Customer", value: selectedBooking.fullName },
                        { label: "Payment Amount", value: inr(amt) },
                        { label: "Payment Method", value: formatPaymentMethod(receiptMethod) },
                        { label: "Payment Date", value: receiptDate },
                        {
                          label: "Remaining After Payment",
                          value: inr(Math.max(0, (selectedBooking.outstandingInr ?? 0) - amt)),
                        },
                      ],
                      confirmLabel: "Save Customer Payment",
                      onConfirm: async () => {
                        const ok = await onRunMutation(
                          `/api/admin/finance/bookings/${encodeURIComponent(selectedBooking.bookingId)}/receipts`,
                          {
                            amountInr: amt,
                            paymentMethod: receiptMethod,
                            referenceCode: receiptRef.trim() || undefined,
                            paidAt: receiptDate,
                            notes: receiptNotes.trim() || undefined,
                            idempotencyKey: makeIdempotencyKey("rcpt"),
                          },
                          `Customer payment of ${inr(amt)} recorded.`,
                        );
                        if (ok) setSelectedBooking(null);
                      },
                    });
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold">Step 2: Record Customer Payment</h4>
                    <button
                      type="button"
                      className="btn-o btn-sm"
                      onClick={() => setReceiptAmount(String(selectedBooking.outstandingInr ?? 0))}
                    >
                      Fill Remaining ({inr(selectedBooking.outstandingInr ?? 0)})
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="label !mt-0" htmlFor="rcpt-amt">
                        Amount received (INR)
                      </label>
                      <input
                        id="rcpt-amt"
                        type="number"
                        min={1}
                        max={selectedBooking.outstandingInr ?? undefined}
                        required
                        className="input"
                        placeholder="Amount received"
                        value={receiptAmount}
                        onChange={(e) => setReceiptAmount(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label !mt-0" htmlFor="rcpt-method">
                        Payment method
                      </label>
                      <select
                        id="rcpt-method"
                        className="input"
                        value={receiptMethod}
                        onChange={(e) => setReceiptMethod(e.target.value as FinancePaymentMethodValue)}
                      >
                        {FINANCE_PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {formatPaymentMethod(m)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label !mt-0" htmlFor="rcpt-date">
                        Payment date
                      </label>
                      <input
                        id="rcpt-date"
                        type="date"
                        required
                        className="input"
                        value={receiptDate}
                        onChange={(e) => setReceiptDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label !mt-0" htmlFor="rcpt-ref">
                        Reference / UTR # (optional)
                      </label>
                      <input
                        id="rcpt-ref"
                        type="text"
                        className="input"
                        placeholder="e.g. UPI-99182"
                        value={receiptRef}
                        onChange={(e) => setReceiptRef(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label !mt-0" htmlFor="rcpt-notes">
                      Notes (optional)
                    </label>
                    <input
                      id="rcpt-notes"
                      type="text"
                      className="input"
                      placeholder="Optional note"
                      value={receiptNotes}
                      onChange={(e) => setReceiptNotes(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-sm" disabled={busy}>
                    Review &amp; Save Payment
                  </button>
                </form>
              )}

            <div className="border-t pt-3">
              <h4 className="mb-2 font-bold">Payment History ({selectedBooking.receipts.length})</h4>
              {selectedBooking.receipts.length === 0 ? (
                <p className="text-stone-500">No payments recorded for this booking yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedBooking.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded bg-stone-50 p-2"
                    >
                      <div>
                        <p className="font-semibold">
                          {inr(r.amountInr)} · {formatPaymentMethod(r.paymentMethod)}
                          {r.referenceCode ? ` · Ref: ${r.referenceCode}` : ""}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {r.paidAt
                            ? formatIstDateTime(new Date(r.paidAt))
                            : formatIstDateTime(new Date(r.createdAt))}{" "}
                          · Recorded by {displayAdminName(r.recordedByName, r.recordedBy)}
                        </p>
                        {r.reversedAt && (
                          <p className="text-[11px] font-medium text-red-700">
                            Cancelled by {displayAdminName(r.reversedByName, r.reversedBy)}:{" "}
                            {r.reversalReason}
                          </p>
                        )}
                      </div>
                      {!r.reversedAt ? (
                        <button
                          type="button"
                          className="btn-o btn-sm text-red-700"
                          disabled={busy}
                          onClick={() =>
                            onRequestCancel({
                              title: "Cancel Customer Payment",
                              summary: `${selectedBooking.referenceNumber} · ${inr(r.amountInr)} (${formatPaymentMethod(r.paymentMethod)})`,
                              onConfirm: async (reason) => {
                                const ok = await onRunMutation(
                                  `/api/admin/finance/receipts/${encodeURIComponent(r.id)}/reverse`,
                                  { reason },
                                  `Customer payment of ${inr(r.amountInr)} cancelled with audit trail.`,
                                );
                                if (ok) setSelectedBooking(null);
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
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
