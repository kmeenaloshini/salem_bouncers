"use client";

import { useState } from "react";
import Modal from "@/components/shared/Modal";
import { cn } from "@/utils/cn";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LedgerStatus =
  | "Not Paid"
  | "Partially Paid"
  | "Fully Paid"
  | "Cancelled"
  | "Amount Due Not Set";

export function derivePaymentStatus(params: {
  totalDue: number | null;
  paid: number;
  isCancelled?: boolean;
}): LedgerStatus {
  if (params.isCancelled) return "Cancelled";
  if (params.totalDue === null) return "Amount Due Not Set";
  if (params.paid <= 0) return "Not Paid";
  if (params.paid < params.totalDue) return "Partially Paid";
  return "Fully Paid";
}

const STATUS_STYLES: Record<LedgerStatus, string> = {
  "Not Paid": "bg-amber-100 text-amber-900",
  "Partially Paid": "bg-blue-100 text-blue-900",
  "Fully Paid": "bg-green-100 text-green-800",
  Cancelled: "bg-red-100 text-red-800",
  "Amount Due Not Set": "bg-stone-200 text-stone-700",
};

export function PaymentStatusBadge({ status }: { status: LedgerStatus }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
        STATUS_STYLES[status],
      )}
    >
      {status}
    </span>
  );
}

const METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  UPI: "UPI",
  CARD: "Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

export function formatPaymentMethod(method: string): string {
  return METHOD_LABELS[method] ?? method;
}

export function displayAdminName(
  resolvedName: string | null | undefined,
  rawId?: string | null,
): string {
  if (resolvedName && resolvedName.trim()) return resolvedName.trim();
  if (rawId && !UUID_RE.test(rawId.trim())) return rawId;
  return "Admin";
}

export function makeIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface PendingConfirmation {
  title: string;
  description: string;
  items: { label: string; value: string }[];
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export function ConfirmActionModal({
  pending,
  busy,
  onClose,
}: {
  pending: PendingConfirmation | null;
  busy: boolean;
  onClose: () => void;
}) {
  return (
    <Modal open={Boolean(pending)} onClose={() => !busy && onClose()} title={pending?.title ?? "Confirm"}>
      {pending && (
        <div className="space-y-4 text-xs">
          <p className="text-stone-600">{pending.description}</p>
          <div className="divide-y rounded-lg border bg-stone-50">
            {pending.items.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="text-stone-500">{item.label}</span>
                <span className="text-right font-semibold text-neutral-900">{item.value}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" className="btn-o btn-sm" disabled={busy} onClick={onClose}>
              Go Back
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void pending.onConfirm()}
            >
              {busy ? "Saving…" : pending.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export interface PendingCancellation {
  title: string;
  summary: string;
  blockedMessage?: string;
  onConfirm: (reason: string) => Promise<void>;
}

export function CancelEntryModal({
  pending,
  busy,
  onClose,
}: {
  pending: PendingCancellation | null;
  busy: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [validationErr, setValidationErr] = useState<string | null>(null);

  const handleClose = () => {
    if (busy) return;
    setReason("");
    setValidationErr(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending?.blockedMessage) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setValidationErr("Please enter a cancellation reason (at least 3 characters).");
      return;
    }
    setValidationErr(null);
    await pending?.onConfirm(trimmed);
    setReason("");
  };

  return (
    <Modal open={Boolean(pending)} onClose={handleClose} title={pending?.title ?? "Cancel Entry"}>
      {pending && (
        <form className="space-y-4 text-xs" onSubmit={handleSubmit}>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <p className="font-semibold">What does cancelling do?</p>
            <p className="mt-1">
              Cancelling does <strong>not</strong> delete this record. The original transaction and your
              cancellation reason stay permanently in the audit history, and active totals are updated
              automatically.
            </p>
          </div>

          <p className="rounded bg-stone-50 p-2.5 font-medium text-neutral-900">{pending.summary}</p>

          {pending.blockedMessage ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
              <p className="font-semibold">Action required before cancelling</p>
              <p className="mt-1">{pending.blockedMessage}</p>
            </div>
          ) : (
            <div>
              <label className="label !mt-0" htmlFor="cancel-reason">
                Reason for cancellation (required)
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                required
                disabled={busy}
                className="input"
                placeholder="e.g. Entered duplicate payment or wrong amount"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              {validationErr && <p className="mt-1 font-medium text-red-700">{validationErr}</p>}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-o btn-sm" disabled={busy} onClick={handleClose}>
              Keep Entry
            </button>
            {!pending.blockedMessage && (
              <button
                type="submit"
                className="btn-o btn-sm border-red-600 text-red-700 hover:bg-red-50"
                disabled={busy}
              >
                {busy ? "Cancelling…" : "Confirm Cancellation"}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
