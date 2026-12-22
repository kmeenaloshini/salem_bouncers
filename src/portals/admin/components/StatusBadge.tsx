import { BOOKING_STATUS_LABELS, type BookingStatusValue } from "@/lib/booking-constants";
import { ENQUIRY_STATUS_LABELS, type EnquiryStatusValue } from "@/lib/enquiry-constants";

const C: Record<string, string> = {
  Pending: "bg-yellow-100 text-yellow-800",
  Confirmed: "bg-green-100 text-green-800",
  Completed: "bg-green-100 text-green-800",
  Accepted: "bg-green-100 text-green-800",
  Rejected: "bg-red-100 text-red-800",
  Cancelled: "bg-red-100 text-red-800",
  NEW: "bg-yellow-100 text-yellow-800",
  IN_PROGRESS: "bg-amber-100 text-amber-800",
  CONTACTED: "bg-blue-100 text-blue-800",
  RESOLVED: "bg-green-100 text-green-800",
  CLOSED: "bg-stone-200 text-stone-700",
  SPAM: "bg-red-100 text-red-800",
  PENDING: "bg-yellow-100 text-yellow-800",
  UNDER_REVIEW: "bg-amber-100 text-amber-800",
  QUOTATION_SHARED: "bg-blue-100 text-blue-800",
  CONFIRMED: "bg-green-100 text-green-800",
  STAFF_ASSIGNED: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-800",
  SENT: "bg-green-100 text-green-800",
  PROCESSING: "bg-blue-100 text-blue-800",
  FAILED: "bg-red-100 text-red-800",
  ABANDONED: "bg-red-200 text-red-900",
};

export default function StatusBadge({ status }: { status: string }) {
  const label =
    BOOKING_STATUS_LABELS[status as BookingStatusValue] ??
    ENQUIRY_STATUS_LABELS[status as EnquiryStatusValue] ??
    status;
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${C[status] || "bg-stone-200 text-stone-700"}`}>
      {label}
    </span>
  );
}
