"use client";

import { useMemo, useState } from "react";
import { formatIstDateTime } from "@/lib/booking-interval";
import type { AdminFinanceOverviewData } from "@/types/finance-api";
import { inr } from "@/utils/format";
import {
  displayAdminName,
  formatPaymentMethod,
  PaymentStatusBadge,
  type PendingCancellation,
} from "./finance-ui-helpers";

type TransactionKind = "CUSTOMER" | "STAFF" | "COMMISSION";

interface UnifiedHistoryRow {
  id: string;
  kind: TransactionKind;
  kindLabel: string;
  dateIso: string;
  partyLabel: string;
  detailLabel: string;
  amountInr: number;
  method: string;
  referenceCode: string | null;
  recordedBy: string;
  isCancelled: boolean;
  cancelledBy: string | null;
  cancellationReason: string | null;
  reverseUrl: string;
}

interface PaymentHistoryTabProps {
  data: AdminFinanceOverviewData | null;
  busy: boolean;
  onRunMutation: (url: string, body: unknown, successMessage: string) => Promise<boolean>;
  onRequestCancel: (pending: PendingCancellation) => void;
}

export default function PaymentHistoryTab({
  data,
  busy,
  onRunMutation,
  onRequestCancel,
}: PaymentHistoryTabProps) {
  const [kindFilter, setKindFilter] = useState<"ALL" | TransactionKind>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "CANCELLED">("ALL");

  const rows = useMemo<UnifiedHistoryRow[]>(() => {
    if (!data) return [];
    const list: UnifiedHistoryRow[] = [];

    for (const b of data.bookings) {
      for (const r of b.receipts) {
        list.push({
          id: `cust-${r.id}`,
          kind: "CUSTOMER",
          kindLabel: "Customer Payment",
          dateIso: r.paidAt ?? r.createdAt,
          partyLabel: b.fullName,
          detailLabel: b.referenceNumber,
          amountInr: r.amountInr,
          method: r.paymentMethod,
          referenceCode: r.referenceCode,
          recordedBy: displayAdminName(r.recordedByName, r.recordedBy),
          isCancelled: Boolean(r.reversedAt) || r.paymentStatus === "REVERSED",
          cancelledBy: r.reversedAt ? displayAdminName(r.reversedByName, r.reversedBy) : null,
          cancellationReason: r.reversalReason,
          reverseUrl: `/api/admin/finance/receipts/${encodeURIComponent(r.id)}/reverse`,
        });
      }
    }

    for (const ob of data.staffObligations) {
      for (const p of ob.payments) {
        list.push({
          id: `staff-${p.id}`,
          kind: "STAFF",
          kindLabel: "Staff Payment",
          dateIso: p.paidAt,
          partyLabel: `${ob.staffName} (${ob.staffCode})`,
          detailLabel: ob.description,
          amountInr: p.amountInr,
          method: p.paymentMethod,
          referenceCode: p.referenceCode,
          recordedBy: displayAdminName(p.recordedByName, p.recordedBy),
          isCancelled: Boolean(p.reversedAt),
          cancelledBy: p.reversedAt ? displayAdminName(p.reversedByName, p.reversedBy) : null,
          cancellationReason: p.reversalReason,
          reverseUrl: `/api/admin/finance/staff/payments/${encodeURIComponent(p.id)}/reverse`,
        });
      }
    }

    for (const cr of data.commissionRecords) {
      for (const p of cr.payments) {
        list.push({
          id: `comm-${p.id}`,
          kind: "COMMISSION",
          kindLabel: "Commission Payment",
          dateIso: p.paidAt,
          partyLabel: `${cr.staffName} (${cr.staffCode})`,
          detailLabel: cr.bookingReference ? `Booking ${cr.bookingReference}` : "Consultancy commission",
          amountInr: p.amountInr,
          method: p.paymentMethod,
          referenceCode: p.referenceCode,
          recordedBy: displayAdminName(p.recordedByName, p.recordedBy),
          isCancelled: Boolean(p.reversedAt),
          cancelledBy: p.reversedAt ? displayAdminName(p.reversedByName, p.reversedBy) : null,
          cancellationReason: p.reversalReason,
          reverseUrl: `/api/admin/finance/commissions/payments/${encodeURIComponent(p.id)}/reverse`,
        });
      }
    }

    list.sort((a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime());
    return list;
  }, [data]);

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (kindFilter !== "ALL" && row.kind !== kindFilter) return false;
      if (statusFilter === "ACTIVE" && row.isCancelled) return false;
      if (statusFilter === "CANCELLED" && !row.isCancelled) return false;
      return true;
    });
  }, [rows, kindFilter, statusFilter]);

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Payment History</h2>
          <p className="text-xs text-stone-600">
            Complete audit log of customer receipts, staff payouts, and commission payments from the
            latest 50 records per category. Cancelled entries remain visible with their reason.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            aria-label="Filter by payment type"
            className="input w-auto"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
          >
            <option value="ALL">All types ({rows.length})</option>
            <option value="CUSTOMER">Customer Payments</option>
            <option value="STAFF">Staff Payments</option>
            <option value="COMMISSION">Commission Payments</option>
          </select>
          <select
            aria-label="Filter by payment status"
            className="input w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          >
            <option value="ALL">Active &amp; Cancelled</option>
            <option value="ACTIVE">Active only</option>
            <option value="CANCELLED">Cancelled only</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-stone-50 p-6 text-center text-xs text-stone-500">
          No payment transactions match these filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                {[
                  "Date (IST)",
                  "Type",
                  "Person / Party",
                  "Details",
                  "Method & Ref",
                  "Recorded By",
                  "Amount",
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
              {filtered.map((row) => (
                <tr key={row.id} className={row.isCancelled ? "opacity-70" : undefined}>
                  <td className="td whitespace-nowrap">
                    {formatIstDateTime(new Date(row.dateIso))}
                  </td>
                  <td className="td font-medium">{row.kindLabel}</td>
                  <td className="td font-semibold">{row.partyLabel}</td>
                  <td className="td">
                    {row.detailLabel}
                    {row.isCancelled && row.cancellationReason && (
                      <span className="block text-[11px] text-red-700">
                        Cancelled by {row.cancelledBy}: {row.cancellationReason}
                      </span>
                    )}
                  </td>
                  <td className="td">
                    {formatPaymentMethod(row.method)}
                    {row.referenceCode ? ` · ${row.referenceCode}` : ""}
                  </td>
                  <td className="td">{row.recordedBy}</td>
                  <td className="td font-semibold">{inr(row.amountInr)}</td>
                  <td className="td">
                    {row.isCancelled ? (
                      <PaymentStatusBadge status="Cancelled" />
                    ) : (
                      <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="td">
                    {!row.isCancelled && (
                      <button
                        type="button"
                        className="btn-o btn-sm text-red-700"
                        disabled={busy}
                        onClick={() =>
                          onRequestCancel({
                            title: `Cancel ${row.kindLabel}`,
                            summary: `${row.partyLabel} · ${row.detailLabel} · ${inr(row.amountInr)}`,
                            onConfirm: async (reason) => {
                              await onRunMutation(
                                row.reverseUrl,
                                { reason },
                                `${row.kindLabel} of ${inr(row.amountInr)} cancelled with audit trail.`,
                              );
                            },
                          })
                        }
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
