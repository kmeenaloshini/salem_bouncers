
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, CalendarDays, CalendarCheck, CalendarClock, CheckCircle2,
  ChevronDown, Clock3, Filter, MapPin, Plus, RefreshCw, Search,
  ShieldCheck, Sparkles, UserCheck, Users, X, XCircle,
  BriefcaseBusiness, Coffee, AlertCircle, Phone, Mail, ArrowRight,
} from "lucide-react";

type Staff = {
  id: string | number;
  name: string;
  service?: string;
  gender?: string;
  height?: string;
  weight?: string;
  exp?: string | number;
  spec?: string;
  lang?: string;
  loc?: string;
  price?: string | number;
  model?: string;
  mobile?: string;
  email?: string;
};

type Availability = {
  id: string | number;
  staffId: string | number;
  startAt: string;
  endAt: string;
  status: "AVAILABLE" | "UNAVAILABLE";
  note?: string | null;
};

type StaffLeave = {
  id: string | number;
  staffId: string | number;
  startAt: string;
  endAt: string;
  status: string;
};

type Assignment = {
  id: string | number;
  staffId: string | number;
  bookingId?: string | number | null;
  bookingReference?: string | null;
  customer?: string | null;
  service?: string | null;
  startAt: string;
  endAt: string;
  location?: string | null;
  notes?: string | null;
  status: "ASSIGNED" | "REMOVED" | "COMPLETED";
};

type Booking = {
  id: string | number;
  customer?: string;
  service?: string;
  date?: string;
  status?: string;
  startAt?: string;
  endAt?: string;
  eventStartAt?: string;
  eventEndAt?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  reference?: string;
  bookingReference?: string;
};

type Tab = "overview" | "availability" | "assignments";
type Notice = { message: string; type: "success" | "error" };

const tabs: { id: Tab; label: string; icon: typeof Activity }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "availability", label: "Availability", icon: CalendarCheck },
  { id: "assignments", label: "Assignments", icon: BriefcaseBusiness },
];

const inputClass =
  "w-full rounded-xl border border-[#deded5] bg-white px-4 py-3 text-sm font-medium text-[#292a25] outline-none transition placeholder:text-[#77786f] focus:border-[#d6ad00] focus:ring-4 focus:ring-[#ffd52e]/20";

const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffd52e] px-5 py-3 text-sm font-bold text-[#292a25] shadow-[0_5px_15px_rgba(239,189,0,0.18)] transition hover:-translate-y-0.5 hover:bg-[#efbd00] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#deded5] bg-white px-4 py-3 text-sm font-semibold text-[#45463e] transition hover:border-[#d8bd55] hover:bg-[#fffdf4]";

function getTodayDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatTime(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function getStaffName(staff: Staff[], staffId: string | number) {
  return (
    staff.find((person) => String(person.id) === String(staffId))?.name ??
    "Unknown staff"
  );
}

function getAssignmentDuration(startAt: string, endAt: string) {
  const start = new Date(startAt);
  const end = new Date(endAt);

  const days = Math.max(
    1,
    Math.ceil(
      (new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime() -
        new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()) /
        86400000
    ) + 1
  );

  return days === 1 ? "1 Day" : `${days} Days`;
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    AVAILABLE: "bg-[#fff8d9] text-[#806300] border-[#eadb9a]",
    UNAVAILABLE: "bg-[#eeeeea] text-[#45463e] border-[#d8d8cf]",
    ASSIGNED: "bg-[#fff3bd] text-[#806300] border-[#eadb9a]",
    COMPLETED: "bg-[#eeeeea] text-[#55564e] border-[#d8d8cf]",
    REMOVED: "bg-[#eeeeea] text-[#55564e] border-[#d8d8cf]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wide ${
        styles[status] ??
        "border-[#d8d8cf] bg-[#f5f4ee] text-[#55564e]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status.replaceAll("_", " ")}
    </span>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof CalendarDays;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff8d9] text-[#987500]">
        <Icon size={27} />
      </div>
      <h3 className="text-base font-bold text-[#30312b]">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[#55564e]">
        {description}
      </p>
    </div>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#252621]/45 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 35, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 280, damping: 25 }}
        className="my-auto w-full max-w-lg overflow-hidden rounded-[25px] border border-white/70 bg-[#fbfbf8] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-[#e5e4dc] px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-[#292a25]">{title}</h2>
            <p className="mt-1 text-sm text-[#55564e]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#f0f0eb] p-2 text-[#55564e] transition hover:bg-[#ffe9a0]"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </motion.div>
    </motion.div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  index,
  accent,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: typeof Users;
  index: number;
  accent: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.45 }}
      whileHover={{ y: -6, scale: 1.015 }}
      className="group relative overflow-hidden rounded-[22px] border border-[#e5e4dc] bg-[#fbfbf8] p-5 shadow-[0_5px_20px_rgba(40,40,30,0.025)]"
    >
      <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#ffd52e]/10 transition-transform duration-700 group-hover:scale-150" />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#55564e]">
            {title}
          </p>
          <motion.p
            key={value}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 text-4xl font-bold tracking-tight text-[#292a25]"
          >
            {value}
          </motion.p>
          <p className="mt-2 text-xs font-medium text-[#55564e]">{subtitle}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${accent}`}>
          <Icon size={22} />
        </div>
      </div>
      <div className="relative mt-5 h-1 overflow-hidden rounded-full bg-[#efeee7]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(value * 10, 100)}%` }}
          transition={{ duration: 1, delay: index * 0.1 }}
          className="h-full rounded-full bg-[#ffd52e]"
        />
      </div>
    </motion.div>
  );
}

function getBookingRange(booking?: Booking | null) {
  if (!booking) return null;

  const startValue = booking.startAt || booking.eventStartAt;
  const endValue = booking.endAt || booking.eventEndAt;

  if (startValue && endValue) {
    const start = new Date(startValue);
    const end = new Date(endValue);

    if (
      Number.isFinite(start.getTime()) &&
      Number.isFinite(end.getTime()) &&
      end > start
    ) {
      return { start, end };
    }
  }

  // Some booking responses provide a date and separate time fields.
  // Do not invent missing times; the server remains authoritative.
  if (booking.date && booking.startTime && booking.endTime) {
    const dateValue = booking.date.slice(0, 10);
    const start = new Date(`${dateValue}T${booking.startTime}:00`);
    const end = new Date(`${dateValue}T${booking.endTime}:00`);

    if (
      Number.isFinite(start.getTime()) &&
      Number.isFinite(end.getTime()) &&
      end > start
    ) {
      return { start, end };
    }
  }

  return null;
}

function isBookingSelectable(booking: Booking) {
  const status = (booking.status || "").toUpperCase();

  return !["CANCELLED", "CANCELED", "COMPLETED", "REJECTED"].includes(status);
}

export default function AvailabilityPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const availabilitySectionRef = useRef<HTMLElement | null>(null);

  const [staff, setStaff] = useState<Staff[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(getTodayDate);

  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);

  const [availabilityForm, setAvailabilityForm] = useState({
    staffId: "",
    startAt: "",
    endAt: "",
    status: "UNAVAILABLE" as "AVAILABLE" | "UNAVAILABLE",
    note: "",
  });

  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);

  // Booking is the source of truth for event date, time and location.
  const [assignmentForm, setAssignmentForm] = useState({
    bookingId: "",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setNotice({ message, type });
      window.setTimeout(() => setNotice(null), 3500);
    },
    []
  );

  const loadData = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);

      try {
        const [availabilityRes, assignmentRes] = await Promise.all([
          fetch("/api/admin/availability", { cache: "no-store" }),
          fetch("/api/admin/availability/assignments", { cache: "no-store" }),
        ]);

        const [availabilityData, assignmentData] = await Promise.all([
          availabilityRes.json(),
          assignmentRes.json(),
        ]);

        if (!availabilityRes.ok) {
          throw new Error(
            availabilityData.error || "Unable to load availability"
          );
        }

        if (!assignmentRes.ok) {
          throw new Error(
            assignmentData.error || "Unable to load assignments"
          );
        }

        setAvailability(
          Array.isArray(availabilityData)
            ? availabilityData
            : availabilityData.availability ?? []
        );

        setLeaves(
          Array.isArray(availabilityData.leaves)
            ? availabilityData.leaves
            : []
        );

        const incomingStaff =
          availabilityData.staff ?? assignmentData.staff ?? [];

        if (Array.isArray(incomingStaff)) {
          setStaff(incomingStaff);
        }

        setAssignments(
          Array.isArray(assignmentData.assignments)
            ? assignmentData.assignments
            : []
        );

        const incomingBookings =
          availabilityData.bookings ?? assignmentData.bookings ?? [];

        setBookings(
          Array.isArray(incomingBookings) ? incomingBookings : []
        );
      } catch (error) {
        notify(
          error instanceof Error ? error.message : "Something went wrong",
          "error"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedDateRange = useMemo(() => {
    const [year, month, day] = selectedDate.split("-").map(Number);

    const start = new Date(year, month - 1, day);
    const end = new Date(year, month - 1, day + 1);

    return { start, end };
  }, [selectedDate]);

  const overlapsSelectedDate = useCallback(
    (item: { startAt: string; endAt: string }) => {
      const start = new Date(item.startAt);
      const end = new Date(item.endAt);

      return (
        Number.isFinite(start.getTime()) &&
        Number.isFinite(end.getTime()) &&
        start < selectedDateRange.end &&
        end > selectedDateRange.start
      );
    },
    [selectedDateRange]
  );

  const unavailableIds = useMemo(
    () =>
      new Set(
        availability
          .filter(
            (item) =>
              item.status === "UNAVAILABLE" &&
              overlapsSelectedDate(item)
          )
          .map((item) => String(item.staffId))
      ),
    [availability, overlapsSelectedDate]
  );

  const leaveIds = useMemo(
    () =>
      new Set(
        leaves
          .filter(
            (item) =>
              item.status === "APPROVED" &&
              overlapsSelectedDate(item)
          )
          .map((item) => String(item.staffId))
      ),
    [leaves, overlapsSelectedDate]
  );

  const assignedIds = useMemo(
    () =>
      new Set(
        assignments
          .filter(
            (item) =>
              item.status === "ASSIGNED" &&
              overlapsSelectedDate(item)
          )
          .map((item) => String(item.staffId))
      ),
    [assignments, overlapsSelectedDate]
  );

  const isStaffAvailable = useCallback(
    (staffId: string | number) => {
      const id = String(staffId);

      return (
        !unavailableIds.has(id) &&
        !leaveIds.has(id) &&
        !assignedIds.has(id)
      );
    },
    [unavailableIds, leaveIds, assignedIds]
  );

  const availableCount = staff.filter((person) =>
    isStaffAvailable(person.id)
  ).length;

  const unavailableCount = staff.length - availableCount;

  const activeAssignments = assignments.filter(
    (item) =>
      item.status === "ASSIGNED" && overlapsSelectedDate(item)
  ).length;

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    return staff.filter((person) => {
      const matchesSearch =
        !query ||
        person.name.toLowerCase().includes(query) ||
        (person.service ?? "").toLowerCase().includes(query) ||
        (person.spec ?? "").toLowerCase().includes(query);

      const available = isStaffAvailable(person.id);

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "AVAILABLE" && available) ||
        (statusFilter === "UNAVAILABLE" && !available);

      return matchesSearch && matchesStatus;
    });
  }, [staff, search, statusFilter, isStaffAvailable]);

  const recentAssignments = assignments
    .filter(
      (item) =>
        item.status === "ASSIGNED" && overlapsSelectedDate(item)
    )
    .slice(0, 5);

  const getAvailabilityReason = (person: Staff) => {
    const id = String(person.id);

    if (assignedIds.has(id)) return "Assigned on selected date";
    if (leaveIds.has(id)) return "Approved leave on selected date";
    if (unavailableIds.has(id)) return "Marked unavailable on selected date";

    return "Available on selected date";
  };

  const getStaffUnavailablePeriods = (staffId: string | number) =>
    availability
      .filter(
        (item) =>
          String(item.staffId) === String(staffId) &&
          item.status === "UNAVAILABLE" &&
          overlapsSelectedDate(item)
      )
      .sort(
        (a, b) =>
          new Date(a.startAt).getTime() -
          new Date(b.startAt).getTime()
      );

  const getStaffApprovedLeaves = (staffId: string | number) =>
    leaves
      .filter(
        (item) =>
          String(item.staffId) === String(staffId) &&
          item.status === "APPROVED" &&
          overlapsSelectedDate(item)
      )
      .sort(
        (a, b) =>
          new Date(a.startAt).getTime() -
          new Date(b.startAt).getTime()
      );

  const getStaffActiveAssignments = (staffId: string | number) =>
    assignments
      .filter(
        (item) =>
          String(item.staffId) === String(staffId) &&
          item.status === "ASSIGNED" &&
          overlapsSelectedDate(item)
      )
      .sort(
        (a, b) =>
          new Date(a.startAt).getTime() -
          new Date(b.startAt).getTime()
      );

  const selectedBooking = useMemo(
    () =>
      bookings.find(
        (booking) => String(booking.id) === String(assignmentForm.bookingId)
      ) ?? null,
    [bookings, assignmentForm.bookingId]
  );

  const assignmentRange = useMemo(
    () => getBookingRange(selectedBooking),
    [selectedBooking]
  );

  const isStaffAvailableForAssignment = useCallback(
    (staffId: string | number) => {
      // If the booking response does not include its complete interval,
      // do not guess its time. The assignment API validates it authoritatively.
      if (!assignmentRange) return true;

      const id = String(staffId);

      const overlaps = (item: { startAt: string; endAt: string }) => {
        const start = new Date(item.startAt);
        const end = new Date(item.endAt);

        return (
          Number.isFinite(start.getTime()) &&
          Number.isFinite(end.getTime()) &&
          start < assignmentRange.end &&
          end > assignmentRange.start
        );
      };

      const hasUnavailable = availability.some(
        (item) =>
          String(item.staffId) === id &&
          item.status === "UNAVAILABLE" &&
          overlaps(item)
      );

      const hasLeave = leaves.some(
        (item) =>
          String(item.staffId) === id &&
          item.status === "APPROVED" &&
          overlaps(item)
      );

      const hasAssignment = assignments.some(
        (item) =>
          String(item.staffId) === id &&
          item.status === "ASSIGNED" &&
          overlaps(item)
      );

      return !hasUnavailable && !hasLeave && !hasAssignment;
    },
    [assignmentRange, availability, leaves, assignments]
  );

  const availableStaff = useMemo(
    () =>
      staff.filter((person) =>
        isStaffAvailableForAssignment(person.id)
      ),
    [staff, isStaffAvailableForAssignment]
  );

  const handleAvailabilitySubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      !availabilityForm.staffId ||
      !availabilityForm.startAt ||
      !availabilityForm.endAt
    ) {
      notify("Please fill all required fields", "error");
      return;
    }

    if (
      new Date(availabilityForm.endAt) <=
      new Date(availabilityForm.startAt)
    ) {
      notify("End time must be after start time", "error");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: availabilityForm.staffId,
          startAt: new Date(availabilityForm.startAt).toISOString(),
          endAt: new Date(availabilityForm.endAt).toISOString(),
          status: availabilityForm.status,
          note: availabilityForm.note,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to save availability");
      }

      notify("Unavailable period saved successfully");
      setShowAvailabilityModal(false);

      setAvailabilityForm({
        staffId: "",
        startAt: "",
        endAt: "",
        status: "UNAVAILABLE",
        note: "",
      });

      await loadData(true);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Unable to save",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignmentSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!assignmentForm.bookingId) {
      notify("Please select a booking", "error");
      return;
    }

    if (!selectedBooking || !isBookingSelectable(selectedBooking)) {
      notify("Please select a valid active booking", "error");
      return;
    }

    if (selectedStaffIds.length === 0) {
      notify("Please select at least one staff member", "error");
      return;
    }

    const invalidStaff = selectedStaffIds.filter(
      (id) => !isStaffAvailableForAssignment(id)
    );

    if (invalidStaff.length > 0) {
      notify(
        "Some selected staff are unavailable for this booking. Please select again.",
        "error"
      );
      await loadData(true);
      return;
    }

    setSubmitting(true);

    try {
      // IMPORTANT:
      // One request for all selected staff.
      // Backend gets the real booking date/time and validates availability.
      const response = await fetch(
        "/api/admin/availability/assignments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: assignmentForm.bookingId,
            staffIds: selectedStaffIds,
            notes: assignmentForm.notes.trim() || undefined,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const conflictMessage = Array.isArray(data.conflicts)
          ? data.conflicts
              .map(
                (conflict: { staffId: string | number; reason: string }) =>
                  `${getStaffName(staff, conflict.staffId)}: ${conflict.reason}`
              )
              .join(", ")
          : "";

        throw new Error(
          conflictMessage || data.error || "Unable to assign staff"
        );
      }

      notify(`${selectedStaffIds.length} staff member(s) assigned successfully`);

      setShowAssignmentModal(false);
      setSelectedStaffIds([]);
      setAssignmentForm({ bookingId: "", notes: "" });

      await loadData(true);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Unable to assign staff",
        "error"
      );
      await loadData(true);
    } finally {
      setSubmitting(false);
    }
  };

  const removeAssignment = async (id: string | number) => {
    if (!window.confirm("Are you sure you want to remove this assignment?")) {
      return;
    }

    try {
      const response = await fetch(
        "/api/admin/availability/assignments",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "remove" }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to remove assignment");
      }

      notify("Assignment removed successfully");
      await loadData(true);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Unable to remove",
        "error"
      );
    }
  };

  return (
    <main
      className="sb-availability-page min-h-screen bg-[#f1f1ed] px-4 py-5 text-[#292a25] sm:px-6 lg:px-8"
    >
      <style jsx global>{`
        .sb-availability-page,
        .sb-availability-page button,
        .sb-availability-page input,
        .sb-availability-page select,
        .sb-availability-page textarea {
          font-family: var(--font-inter), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .sb-availability-page :is(h1,h2,h3,h4,.availability-display) {
          font-family: var(--font-manrope), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        @keyframes floatSoft {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @keyframes pulseSoft {
          0%, 100% { opacity: 0.45; transform: scale(0.95); }
          50% { opacity: 0.9; transform: scale(1.05); }
        }
        .float-soft { animation: floatSoft 5s ease-in-out infinite; }
        .pulse-soft { animation: pulseSoft 3s ease-in-out infinite; }
        .availability-scroll::-webkit-scrollbar {
          height: 5px;
          width: 5px;
        }
        .availability-scroll::-webkit-scrollbar-thumb {
          background: #d9d8ce;
          border-radius: 20px;
        }
        .availability-display {
          font-family: var(--font-manrope), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.3;
        }
        .sb-availability-page {
          width:100%;
          min-width:0;
          padding:clamp(12px,2vw,32px);
          font-size:clamp(12px,.9vw,15px);
        }
        .sb-availability-page > div { width:100%; min-width:0; }
        .sb-availability-page :is(button,input,select,textarea) {
          max-width:100%;
          min-width:0;
        }
        .sb-availability-page :is(h1,h2,h3,p,span,label) {
          overflow-wrap:anywhere;
        }
        .sb-availability-page .availability-scroll {
          max-width:100%;
          overflow-x:auto;
          -webkit-overflow-scrolling:touch;
        }
        .sb-availability-page table { min-width:620px; }
        .sb-availability-page [class*="grid-cols-"] { min-width:0; }
        @media (max-width:1024px) {
          .sb-availability-page { padding:18px; }
          .sb-availability-page .availability-display {
            font-size:clamp(20px,3vw,30px);
          }
        }
        @media (max-width:768px) {
          .sb-availability-page { padding:14px; }
          .sb-availability-page :is(.flex.items-center.justify-between,.flex.justify-between) {
            flex-wrap:wrap;
            gap:12px;
          }
          .sb-availability-page button { min-height:40px; }
          .sb-availability-page input,
          .sb-availability-page select,
          .sb-availability-page textarea { font-size:16px; }
          .sb-availability-page .availability-scroll { margin-inline:-2px; }
          .sb-availability-page .availability-display {
            font-size:clamp(19px,5vw,26px);
          }
        }
        @media (max-width:520px) {
          .sb-availability-page { padding:10px; }
          .sb-availability-page .mx-auto.max-w-\\[1500px\\] { width:100%; }
          .sb-availability-page :is(.rounded-2xl,.rounded-3xl) {
            border-radius:16px;
          }
          .sb-availability-page :is(.p-6,.p-8) { padding:14px; }
          .sb-availability-page :is(.px-6,.px-8) { padding-inline:14px; }
          .sb-availability-page :is(.text-3xl,.text-4xl) {
            font-size:clamp(21px,6vw,27px);
            line-height:1.2;
          }
          .sb-availability-page :is(.text-xl,.text-2xl) {
            font-size:clamp(17px,4.8vw,21px);
          }
          .sb-availability-page .availability-scroll { border-radius:12px; }
          .sb-availability-page table { min-width:570px; }
        }
        @media (prefers-reduced-motion:reduce) {
          .sb-availability-page *,
          .sb-availability-page *::before,
          .sb-availability-page *::after {
            animation-duration:.01ms!important;
            transition-duration:.01ms!important;
            scroll-behavior:auto!important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1500px]">
        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#efbd00]" />
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#55564e]">
                Salem Bouncers / Administration
              </p>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Staff <span className="text-[#b28a00]">Availability</span>
            </h1>

            <p className="mt-2 text-sm font-medium text-[#55564e]">
              Manage your team, schedules, availability and event assignments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              className={buttonSecondary}
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setShowAvailabilityModal(true)}
              className={buttonSecondary}
            >
              <CalendarClock size={16} />
              Set availability
            </button>

            <button
              type="button"
              onClick={() => setShowAssignmentModal(true)}
              className={buttonPrimary}
            >
              <Plus size={17} />
              Assign staff
            </button>
          </div>
        </motion.header>

        {/* HERO */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative mb-6 overflow-hidden rounded-[28px] border border-[#eadb9a] bg-[#fff9df] px-6 py-7 sm:px-9 sm:py-9"
        >
          <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#ffd52e]/25 blur-2xl" />
          <div className="absolute -bottom-24 right-[25%] h-48 w-48 rounded-full bg-white/70 blur-2xl" />
          <div className="absolute right-10 top-8 hidden opacity-20 sm:block">
            <ShieldCheck size={115} strokeWidth={0.8} />
          </div>

          <div className="relative z-10 max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#eadb9a] bg-white/75 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#806300]">
              <Sparkles size={14} />
              Team operations centre
            </div>

            <h2 className="availability-display max-w-xl text-[27px] text-[#292a25] sm:text-[38px]">
              The right team.
              <br />
              <span className="text-[#987500]">At the right time.</span>
            </h2>

            <p className="mt-4 max-w-lg text-sm font-medium leading-7 text-[#45463e] sm:text-base">
              Manage your team's availability, plan event assignments and keep
              every operation running smoothly.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setTab("availability")}
                className="inline-flex items-center gap-2 rounded-xl bg-[#292a25] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-1 hover:bg-[#414239]"
              >
                View team availability
                <ArrowRight size={15} />
              </button>

              <div className="flex items-center gap-2 text-xs font-semibold text-[#55564e]">
                <span className="pulse-soft h-2 w-2 rounded-full bg-[#d6ad00]" />
                Live team overview
              </div>
            </div>
          </div>

          <div className="float-soft absolute bottom-7 right-12 hidden rounded-2xl border border-white/80 bg-white/80 p-4 shadow-lg backdrop-blur-md lg:block">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffd52e]">
                <Users size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-[#55564e]">TOTAL TEAM</p>
                <p className="text-xl font-bold">{staff.length} Members</p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* SELECTED DATE */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5dfc8] bg-[#fbfbf8] px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#77786f]">
              Availability date
            </p>
            <p className="mt-1 text-sm font-bold text-[#292a25]">
              {formatDate(`${selectedDate}T00:00:00`)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate(getTodayDate())}
            className={buttonSecondary}
          >
            <CalendarDays size={15} />
            Today
          </button>
        </div>

        {/* STATISTICS */}
        <section className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total team"
            value={staff.length}
            subtitle="Registered staff members"
            icon={Users}
            index={0}
            accent="bg-[#fff3bd] text-[#9a7900]"
          />
          <StatCard
            title="Available"
            value={availableCount}
            subtitle="Available on selected date"
            icon={UserCheck}
            index={1}
            accent="bg-[#fff3bd] text-[#806300]"
          />
          <StatCard
            title="Not available"
            value={unavailableCount}
            subtitle="Assigned, leave or unavailable"
            icon={Coffee}
            index={2}
            accent="bg-[#eeeeea] text-[#55564e]"
          />
          <StatCard
            title="Active assignments"
            value={activeAssignments}
            subtitle="Assignments on selected date"
            icon={BriefcaseBusiness}
            index={3}
            accent="bg-[#e9e9e3] text-[#55564e]"
          />
        </section>

        {/* TABS */}
        <div className="mb-6 overflow-x-auto availability-scroll">
          <div className="flex min-w-max items-center gap-2 rounded-2xl border border-[#e4e3dc] bg-[#fbfbf8] p-2">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;

              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`relative flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? "bg-[#ffd52e] text-[#292a25] shadow-sm"
                      : "text-[#55564e] hover:bg-[#f2f1e9]"
                  }`}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 gap-5 xl:grid-cols-[1.25fr_0.75fr]"
            >
              <section className="overflow-hidden rounded-[24px] border border-[#e4e3dc] bg-[#fbfbf8]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ecebe4] px-5 py-5 sm:px-6">
                  <div>
                    <h2 className="text-lg font-bold">Team overview</h2>
                    <p className="mt-1 text-sm font-medium text-[#55564e]">
                      Staff availability for {formatDate(`${selectedDate}T00:00:00`)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab("availability")}
                    className="flex items-center gap-1 text-sm font-bold text-[#987500]"
                  >
                    View all <ArrowRight size={13} />
                  </button>
                </div>

                {loading ? (
                  <div className="space-y-3 p-5">
                    {[1, 2, 3].map((item) => (
                      <div
                        key={item}
                        className="h-20 animate-pulse rounded-2xl bg-[#f0f0e9]"
                      />
                    ))}
                  </div>
                ) : staff.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="No staff members found"
                    description="Your staff members will appear here once they are available in the system."
                  />
                ) : (
                  <div className="divide-y divide-[#efeee8]">
                    {staff.slice(0, 6).map((person, index) => {
                      const available = isStaffAvailable(person.id);

                      return (
                        <motion.div
                          key={person.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-[#fffdf4] sm:px-6"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#fff1b7] text-base font-bold text-[#8d6d00]">
                              {person.name.slice(0, 1).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold">
                                {person.name}
                              </p>
                              <p className="mt-1 truncate text-xs font-medium text-[#55564e]">
                                {person.service || person.spec || "Security team"}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <StatusPill status={available ? "AVAILABLE" : "UNAVAILABLE"} />
                            <span className="text-[11px] font-medium text-[#55564e]">
                              {getAvailabilityReason(person)}
                            </span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="space-y-5">
                <section className="rounded-[24px] border border-[#e4e3dc] bg-[#fbfbf8] p-5 sm:p-6">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">Quick actions</h2>
                      <p className="mt-1 text-sm font-medium text-[#55564e]">
                        Manage your operations
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#fff3bd] p-2 text-[#9a7900]">
                      <Sparkles size={18} />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowAssignmentModal(true)}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-[#e9e7dd] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#e8c64d] hover:shadow-md"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff2b7] text-[#9a7900]">
                        <Plus size={19} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold">Assign staff</p>
                        <p className="mt-1 text-xs font-medium text-[#55564e]">
                          Allocate multiple staff to an event
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-[#77786f] group-hover:translate-x-1" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAvailabilityModal(true)}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-[#e9e7dd] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#e8c64d] hover:shadow-md"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eeeeea] text-[#55564e]">
                        <CalendarClock size={19} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold">Update availability</p>
                        <p className="mt-1 text-xs font-medium text-[#55564e]">
                          Set a staff member's schedule
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-[#77786f] group-hover:translate-x-1" />
                    </button>
                  </div>
                </section>

                <section className="rounded-[24px] border border-[#e7dcae] bg-[#fff9e3] p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-[#ffd52e] p-2.5 text-[#292a25]">
                      <Activity size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold">Team status</h3>
                      <p className="mt-1 text-sm font-medium leading-6 text-[#55503f]">
                        {availableCount} of {staff.length} team members are
                        available on {formatDate(`${selectedDate}T00:00:00`)}.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-white">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: staff.length
                          ? `${(availableCount / staff.length) * 100}%`
                          : "0%",
                      }}
                      transition={{ duration: 0.9 }}
                      className="rounded-full bg-[#d6ad00]"
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-xs font-bold text-[#55503f]">
                    <span>Available: {availableCount}</span>
                    <span>Unavailable: {unavailableCount}</span>
                  </div>
                </section>
              </div>

              <section className="overflow-hidden rounded-[24px] border border-[#e4e3dc] bg-[#fbfbf8] xl:col-span-2">
                <div className="flex items-center justify-between border-b border-[#ecebe4] px-5 py-5 sm:px-6">
                  <div>
                    <h2 className="text-lg font-bold">Recent assignments</h2>
                    <p className="mt-1 text-sm font-medium text-[#55564e]">
                      Active allocations on selected date
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("assignments")}
                    className="text-sm font-bold text-[#987500]"
                  >
                    View all →
                  </button>
                </div>

                {recentAssignments.length === 0 ? (
                  <EmptyState
                    icon={BriefcaseBusiness}
                    title="No assignments on this date"
                    description="There are no active staff allocations for the selected date."
                  />
                ) : (
                  <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
                    {recentAssignments.map((item, index) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.07 }}
                        className="rounded-2xl border border-[#e9e8e0] bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold">
                            {getStaffName(staff, item.staffId)}
                          </p>
                          <StatusPill status={item.status} />
                        </div>

                        <div className="mt-4 space-y-3 text-sm font-medium text-[#55564e]">
                          <p className="flex items-center gap-2">
                            <CalendarDays size={14} />
                            {formatDate(item.startAt)}
                            {formatDate(item.startAt) !== formatDate(item.endAt)
                              ? ` – ${formatDate(item.endAt)}`
                              : ""}
                          </p>
                          <p className="flex items-center gap-2">
                            <Clock3 size={14} />
                            {formatTime(item.startAt)} – {formatTime(item.endAt)}
                          </p>
                          <p className="flex items-center gap-2">
                            <MapPin size={14} />
                            {item.location || "Location not specified"}
                          </p>
                          <span className="inline-flex rounded-full bg-[#fff3bd] px-2.5 py-1 text-[10px] font-bold text-[#806300]">
                            {getAssignmentDuration(item.startAt, item.endAt)}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </section>
            </motion.div>
          )}

          {/* AVAILABILITY */}
          {tab === "availability" && (
            <motion.section
              ref={availabilitySectionRef}
              key="availability"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              onAnimationComplete={() => {
                if (tab === "availability") {
                  availabilitySectionRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }
              }}
              className="scroll-mt-6 overflow-hidden rounded-[24px] border border-[#e4e3dc] bg-[#fbfbf8]"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-[#ecebe4] px-5 py-5 sm:px-6 lg:flex-row lg:items-end">
                <div>
                  <h2 className="text-lg font-bold">Staff availability</h2>
                  <p className="mt-1 text-sm font-medium text-[#55564e]">
                    Check each team member's status for the selected date.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#55564e]">
                      Select date
                    </label>

                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(event) => setSelectedDate(event.target.value)}
                      className={`${inputClass} w-auto min-w-[175px]`}
                    />

                    <button
                      type="button"
                      onClick={() => setSelectedDate(getTodayDate())}
                      className={buttonSecondary}
                    >
                      Today
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68695f]"
                    />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search staff..."
                      className={`${inputClass} pl-9 sm:w-56`}
                    />
                  </div>

                  <div className="relative">
                    <Filter
                      size={15}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#68695f]"
                    />
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      className={`${inputClass} appearance-none pl-9 pr-9 sm:w-44`}
                    >
                      <option value="ALL">All staff</option>
                      <option value="AVAILABLE">Available</option>
                      <option value="UNAVAILABLE">Unavailable</option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#68695f]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 border-b border-[#ecebe4] px-5 py-3 text-xs font-semibold text-[#55564e] sm:px-6">
                <span>
                  <strong className="text-[#806300]">{availableCount}</strong> Available
                </span>
                <span>
                  <strong>{unavailableCount}</strong> Unavailable
                </span>
                <span>
                  <strong>{activeAssignments}</strong> Assigned
                </span>
              </div>

              {loading ? (
                <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((item) => (
                    <div
                      key={item}
                      className="h-44 animate-pulse rounded-2xl bg-[#f0f0e9]"
                    />
                  ))}
                </div>
              ) : filteredStaff.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="No matching staff"
                  description="Try another search or change the status filter."
                />
              ) : (
                <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredStaff.map((person, index) => {
                    const available = isStaffAvailable(person.id);

                    return (
                      <motion.article
                        key={person.id}
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.045 }}
                        whileHover={{ y: -5 }}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedStaff(person)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedStaff(person);
                          }
                        }}
                        aria-label={`View availability details for ${person.name}`}
                        className="group relative cursor-pointer overflow-hidden rounded-[21px] border border-[#e7e6de] bg-white p-5 transition-shadow hover:border-[#d6ad00] hover:shadow-[0_12px_30px_rgba(40,40,30,0.07)] focus:outline-none focus:ring-2 focus:ring-[#d6ad00]"
                      >
                        <div
                          className={`absolute left-0 top-0 h-1 w-full ${
                            available ? "bg-[#d6ad00]" : "bg-[#efbd00]"
                          }`}
                        />

                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fff2b8] text-lg font-bold text-[#8d6d00]">
                              {person.name.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-bold">
                                {person.name}
                              </h3>
                              <p className="mt-1 truncate text-sm font-medium text-[#55564e]">
                                {person.service || person.spec || "Security staff"}
                              </p>
                            </div>
                          </div>

                          <StatusPill status={available ? "AVAILABLE" : "UNAVAILABLE"} />
                        </div>

                        <div className="my-5 h-px bg-[#efeee8]" />

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-[#55564e]">
                              Experience
                            </p>
                            <p className="mt-1 text-sm font-bold text-[#45463e]">
                              {person.exp ? `${person.exp} years` : "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-[#55564e]">
                              Location
                            </p>
                            <p className="mt-1 truncate text-sm font-bold text-[#45463e]">
                              {person.loc || "—"}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`mt-5 flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold ${
                            available
                              ? "bg-[#f5f4ee] text-[#55564e]"
                              : "bg-[#fff5dd] text-[#806300]"
                          }`}
                        >
                          {available ? (
                            <CheckCircle2 size={15} />
                          ) : (
                            <AlertCircle size={15} />
                          )}
                          {getAvailabilityReason(person)}
                        </div>

                        <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-[#e5dfc8] bg-[#fffdf4] px-3 py-2.5 text-xs font-bold text-[#806300]">
                          <span>Click to view availability details</span>
                          <ArrowRight size={14} />
                        </div>

                        {(person.mobile || person.email) && (
                          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#55564e]">
                            {person.mobile && (
                              <span className="flex items-center gap-1.5">
                                <Phone size={13} />
                                {person.mobile}
                              </span>
                            )}
                            {person.email && (
                              <span className="flex items-center gap-1.5">
                                <Mail size={13} />
                                {person.email}
                              </span>
                            )}
                          </div>
                        )}
                      </motion.article>
                    );
                  })}
                </div>
              )}

              <div className="border-t border-[#ecebe4] px-5 py-4 text-sm font-medium text-[#55564e] sm:px-6">
                Showing {filteredStaff.length} of {staff.length} team members
                for {formatDate(`${selectedDate}T00:00:00`)}
              </div>
            </motion.section>
          )}

          {/* ASSIGNMENTS */}
          {tab === "assignments" && (
            <motion.section
              key="assignments"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="overflow-hidden rounded-[24px] border border-[#e4e3dc] bg-[#fbfbf8]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ecebe4] px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-lg font-semibold text-[#292a25]">
                    Staff assignments
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#55564e]">
                    View assignment dates, time, duration and staff allocation
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAssignmentModal(true)}
                  className={buttonPrimary}
                >
                  <Plus size={16} />
                  New assignment
                </button>
              </div>

              {assignments.length === 0 ? (
                <EmptyState
                  icon={BriefcaseBusiness}
                  title="No assignments yet"
                  description="Create an assignment to allocate a staff member to an event."
                />
              ) : (
                <div className="availability-scroll overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left">
                    <thead className="bg-[#f5f4ee] text-xs font-bold uppercase tracking-wider text-[#55564e]">
                      <tr>
                        <th className="px-6 py-4">Staff member</th>
                        <th className="px-6 py-4">Assignment date</th>
                        <th className="px-6 py-4">Time</th>
                        <th className="px-6 py-4">Duration</th>
                        <th className="px-6 py-4">Location</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#efeee8]">
                      {assignments.map((item) => (
                        <tr
                          key={item.id}
                          className="transition hover:bg-[#fffdf4]"
                        >
                          <td className="px-6 py-5">
                            <p className="text-sm font-bold">
                              {getStaffName(staff, item.staffId)}
                            </p>
                            <p className="mt-1 text-xs font-medium text-[#55564e]">
                              ID: {item.staffId}
                            </p>
                          </td>

                          <td className="px-6 py-5">
                            <div className="flex items-center gap-2 text-sm font-bold">
                              <CalendarDays size={15} className="text-[#987500]" />
                              {formatDate(item.startAt)}
                              {formatDate(item.startAt) !== formatDate(item.endAt)
                                ? ` – ${formatDate(item.endAt)}`
                                : ""}
                            </div>
                          </td>

                          <td className="px-6 py-5">
                            <p className="flex items-center gap-2 text-sm font-medium text-[#55564e]">
                              <Clock3 size={14} />
                              {formatTime(item.startAt)} – {formatTime(item.endAt)}
                            </p>
                          </td>

                          <td className="px-6 py-5">
                            <span className="inline-flex rounded-full bg-[#fff3bd] px-3 py-1.5 text-xs font-bold text-[#806300]">
                              {getAssignmentDuration(item.startAt, item.endAt)}
                            </span>
                          </td>

                          <td className="px-6 py-5 text-sm font-medium text-[#55564e]">
                            <span className="flex items-center gap-1.5">
                              <MapPin size={14} />
                              {item.location || "—"}
                            </span>
                          </td>

                          <td className="px-6 py-5">
                            <StatusPill status={item.status} />
                          </td>

                          <td className="px-6 py-5 text-right">
                            {item.status === "ASSIGNED" && (
                              <button
                                type="button"
                                onClick={() => removeAssignment(item.id)}
                                className="rounded-lg border border-[#d8d8cf] bg-[#eeeeea] px-3 py-2 text-xs font-bold text-[#45463e] transition hover:bg-[#e4e4dc]"
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        {/* STAFF DETAILS MODAL */}
        <AnimatePresence>
          {selectedStaff &&
            (() => {
              const person = selectedStaff;
              const available = isStaffAvailable(person.id);
              const unavailablePeriods = getStaffUnavailablePeriods(person.id);
              const staffLeaves = getStaffApprovedLeaves(person.id);
              const staffAssignments = getStaffActiveAssignments(person.id);

              return (
                <Modal
                  title={person.name}
                  subtitle={`Schedule details for ${formatDate(`${selectedDate}T00:00:00`)}`}
                  onClose={() => setSelectedStaff(null)}
                >
                  <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e9e7dd] bg-white p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff2b8] text-lg font-bold text-[#8d6d00]">
                          {person.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-[#292a25]">{person.name}</p>
                          <p className="mt-1 text-xs font-medium text-[#55564e]">
                            {person.service || person.spec || "Security staff"}
                          </p>
                        </div>
                      </div>
                      <StatusPill status={available ? "AVAILABLE" : "UNAVAILABLE"} />
                    </div>

                    <div className="rounded-xl border border-[#e5dfc8] bg-[#fff9df] p-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#806300]">
                        Selected date
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#292a25]">
                        {formatDate(`${selectedDate}T00:00:00`)}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#f5f4ee] p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#77786f]">
                          Experience
                        </p>
                        <p className="mt-1 text-sm font-bold">
                          {person.exp ? `${person.exp} years` : "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#f5f4ee] p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#77786f]">
                          Location
                        </p>
                        <p className="mt-1 text-sm font-bold">{person.loc || "—"}</p>
                      </div>
                    </div>

                    <section>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#292a25]">
                          Unavailable periods
                        </h3>
                        <span className="text-xs font-semibold text-[#77786f]">
                          {unavailablePeriods.length} record(s)
                        </span>
                      </div>

                      {unavailablePeriods.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#deded5] bg-white p-4 text-sm font-medium text-[#55564e]">
                          No unavailable period on this date.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {unavailablePeriods.map((period) => (
                            <div
                              key={period.id}
                              className="rounded-xl border border-[#d8d8cf] bg-[#f5f4ee] p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-bold text-[#45463e]">
                                  {formatDate(period.startAt)}
                                  {formatDate(period.startAt) !== formatDate(period.endAt)
                                    ? ` – ${formatDate(period.endAt)}`
                                    : ""}
                                </p>
                                <StatusPill status="UNAVAILABLE" />
                              </div>
                              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#45463e]">
                                <Clock3 size={14} />
                                {formatTime(period.startAt)} – {formatTime(period.endAt)}
                              </p>
                              {period.note && (
                                <p className="mt-2 text-sm leading-6 text-[#45463e]">
                                  Reason: {period.note}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#292a25]">
                          Approved leave
                        </h3>
                        <span className="text-xs font-semibold text-[#77786f]">
                          {staffLeaves.length} record(s)
                        </span>
                      </div>

                      {staffLeaves.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#deded5] bg-white p-4 text-sm font-medium text-[#55564e]">
                          No approved leave on this date.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {staffLeaves.map((leave) => (
                            <div
                              key={leave.id}
                              className="rounded-xl border border-[#d8d8cf] bg-[#f5f4ee] p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-bold">
                                  {formatDate(leave.startAt)}
                                  {formatDate(leave.startAt) !== formatDate(leave.endAt)
                                    ? ` – ${formatDate(leave.endAt)}`
                                    : ""}
                                </p>
                                <StatusPill status="UNAVAILABLE" />
                              </div>
                              <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                                <Clock3 size={14} />
                                {formatTime(leave.startAt)} – {formatTime(leave.endAt)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#292a25]">
                          Assigned schedules
                        </h3>
                        <span className="text-xs font-semibold text-[#77786f]">
                          {staffAssignments.length} record(s)
                        </span>
                      </div>

                      {staffAssignments.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#deded5] bg-white p-4 text-sm font-medium text-[#55564e]">
                          No active assignment on this date.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {staffAssignments.map((assignment) => (
                            <div
                              key={assignment.id}
                              className="rounded-xl border border-[#eadb9a] bg-[#fff9df] p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-bold text-[#806300]">
                                  {formatDate(assignment.startAt)}
                                  {formatDate(assignment.startAt) !== formatDate(assignment.endAt)
                                    ? ` – ${formatDate(assignment.endAt)}`
                                    : ""}
                                </p>
                                <StatusPill status="ASSIGNED" />
                              </div>
                              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#806300]">
                                <Clock3 size={14} />
                                {formatTime(assignment.startAt)} – {formatTime(assignment.endAt)}
                              </p>
                              {assignment.location && (
                                <p className="mt-2 flex items-center gap-2 text-sm text-[#806300]">
                                  <MapPin size={14} />
                                  {assignment.location}
                                </p>
                              )}
                              {assignment.notes && (
                                <p className="mt-2 text-sm leading-6 text-[#806300]">
                                  Notes: {assignment.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {(person.mobile || person.email) && (
                      <div className="flex flex-col gap-2 border-t border-[#ecebe4] pt-4 text-sm font-medium text-[#55564e]">
                        {person.mobile && (
                          <p className="flex items-center gap-2">
                            <Phone size={14} />
                            {person.mobile}
                          </p>
                        )}
                        {person.email && (
                          <p className="flex items-center gap-2">
                            <Mail size={14} />
                            {person.email}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedStaff(null)}
                      className={`${buttonPrimary} w-full`}
                    >
                      Close details
                    </button>
                  </div>
                </Modal>
              );
            })()}
        </AnimatePresence>

        {/* SET UNAVAILABLE MODAL */}
        <AnimatePresence>
          {showAvailabilityModal && (
            <Modal
              title="Set staff unavailability"
              subtitle="Block a specific date and time for a team member."
              onClose={() => setShowAvailabilityModal(false)}
            >
              <form onSubmit={handleAvailabilitySubmit} className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                    Select staff *
                  </label>
                  <select
                    required
                    value={availabilityForm.staffId}
                    onChange={(event) =>
                      setAvailabilityForm((previous) => ({
                        ...previous,
                        staffId: event.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="">Choose a staff member</option>
                    {staff.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                    Availability status *
                  </label>
                  <select
                    value={availabilityForm.status}
                    onChange={(event) =>
                      setAvailabilityForm((previous) => ({
                        ...previous,
                        status: event.target.value as "AVAILABLE" | "UNAVAILABLE",
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="UNAVAILABLE">Unavailable</option>
                    <option value="AVAILABLE" disabled>
                      Available (default)
                    </option>
                  </select>
                  <p className="mt-1 text-xs text-[#77786f]">
                    Staff are available by default. Select Unavailable to create a time block.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                      Start *
                    </label>
                    <input
                      required
                      type="datetime-local"
                      value={availabilityForm.startAt}
                      onChange={(event) =>
                        setAvailabilityForm((previous) => ({
                          ...previous,
                          startAt: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                      End *
                    </label>
                    <input
                      required
                      type="datetime-local"
                      value={availabilityForm.endAt}
                      onChange={(event) =>
                        setAvailabilityForm((previous) => ({
                          ...previous,
                          endAt: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                    Note
                  </label>
                  <textarea
                    rows={3}
                    value={availabilityForm.note}
                    onChange={(event) =>
                      setAvailabilityForm((previous) => ({
                        ...previous,
                        note: event.target.value,
                      }))
                    }
                    placeholder="Add a note..."
                    className={`${inputClass} resize-none`}
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAvailabilityModal(false)}
                    className={`${buttonSecondary} flex-1`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`${buttonPrimary} flex-1`}
                  >
                    {submitting ? "Saving..." : "Save unavailable time"}
                  </button>
                </div>
              </form>
            </Modal>
          )}
        </AnimatePresence>

        {/* ASSIGNMENT MODAL */}
        <AnimatePresence>
          {showAssignmentModal && (
            <Modal
              title="Create staff assignment"
              subtitle="Select an existing booking and allocate available staff."
              onClose={() => setShowAssignmentModal(false)}
            >
              <form onSubmit={handleAssignmentSubmit} className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                    Select booking *
                  </label>

                  <select
                    required
                    value={assignmentForm.bookingId}
                    onChange={(event) => {
                      setAssignmentForm((previous) => ({
                        ...previous,
                        bookingId: event.target.value,
                      }));
                      setSelectedStaffIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Choose an active booking</option>
                    {bookings
                      .filter(isBookingSelectable)
                      .map((booking) => (
                        <option key={booking.id} value={booking.id}>
                          {booking.customer || "Booking"} — {booking.service || "Event"}
                          {booking.date ? ` (${formatDate(booking.date)})` : ""}
                          {booking.reference || booking.bookingReference
                            ? ` · ${booking.reference || booking.bookingReference}`
                            : ""}
                        </option>
                      ))}
                  </select>

                  {bookings.filter(isBookingSelectable).length === 0 && (
                    <p className="mt-2 text-xs font-medium text-[#806300]">
                      No active bookings available. Create or confirm a booking first.
                    </p>
                  )}
                </div>

                {selectedBooking && (
                  <div className="rounded-xl border border-[#e8dfb9] bg-[#fff9e3] p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#806300]">
                      Selected booking
                    </p>
                    <p className="mt-2 text-sm font-bold text-[#292a25]">
                      {selectedBooking.customer || "Booking"}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#55564e]">
                      {selectedBooking.service || "Event"}
                    </p>

                    {selectedBooking.date && (
                      <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#55564e]">
                        <CalendarDays size={14} />
                        {formatDate(selectedBooking.date)}
                      </p>
                    )}

                    {assignmentRange && (
                      <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#55564e]">
                        <Clock3 size={14} />
                        {formatDate(assignmentRange.start.toISOString())}
                        {" · "}
                        {formatTime(assignmentRange.start.toISOString())}
                        {" – "}
                        {formatTime(assignmentRange.end.toISOString())}
                      </p>
                    )}

                    {(selectedBooking.location) && (
                      <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#55564e]">
                        <MapPin size={14} />
                        {selectedBooking.location}
                      </p>
                    )}

                    <p className="mt-3 text-xs leading-5 text-[#806300]">
                      Booking schedule is used for assignment. The server checks the
                      actual event time before saving.
                    </p>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#45463e]">
                      Select staff *
                    </label>
                    <span className="rounded-full bg-[#fff3bd] px-3 py-1 text-xs font-bold text-[#806300]">
                      {selectedStaffIds.length} Selected
                    </span>
                  </div>

                  <p className="mb-2 text-xs font-medium text-[#55564e]">
                    Staff availability is checked against the selected booking.
                  </p>

                  <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-[#deded5] bg-white p-3">
                    {!assignmentForm.bookingId ? (
                      <p className="p-3 text-sm font-medium text-[#55564e]">
                        Select a booking first to choose staff.
                      </p>
                    ) : availableStaff.length === 0 ? (
                      <p className="p-3 text-sm font-medium text-[#55564e]">
                        No staff members currently available for this booking.
                      </p>
                    ) : (
                      availableStaff.map((person) => {
                        const id = String(person.id);
                        const checked = selectedStaffIds.includes(id);

                        return (
                          <label
                            key={person.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                              checked
                                ? "border-[#d6ad00] bg-[#fff9df]"
                                : "border-[#efeee8] hover:bg-[#fafaf6]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) =>
                                setSelectedStaffIds((previous) =>
                                  event.target.checked
                                    ? [...previous, id]
                                    : previous.filter((value) => value !== id)
                                )
                              }
                              className="h-4 w-4 accent-[#d6ad00]"
                            />

                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fff2b8] text-sm font-bold text-[#8d6d00]">
                              {person.name.slice(0, 1).toUpperCase()}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold">{person.name}</p>
                              <p className="text-xs text-[#55564e]">
                                {person.service || person.spec || "Security staff"}
                              </p>
                            </div>

                            {checked && (
                              <CheckCircle2 size={18} className="text-[#987500]" />
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-2 flex justify-between">
                    <button
                      type="button"
                      disabled={!assignmentForm.bookingId}
                      onClick={() =>
                        setSelectedStaffIds(
                          availableStaff.map((person) => String(person.id))
                        )
                      }
                      className="text-xs font-bold text-[#987500] disabled:opacity-40"
                    >
                      Select all available
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedStaffIds([])}
                      className="text-xs font-bold text-[#55564e]"
                    >
                      Clear selection
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#45463e]">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={assignmentForm.notes}
                    onChange={(event) =>
                      setAssignmentForm((previous) => ({
                        ...previous,
                        notes: event.target.value,
                      }))
                    }
                    placeholder="Additional instructions..."
                    className={`${inputClass} resize-none`}
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAssignmentModal(false);
                      setSelectedStaffIds([]);
                    }}
                    className={`${buttonSecondary} flex-1`}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !assignmentForm.bookingId ||
                      selectedStaffIds.length === 0
                    }
                    className={`${buttonPrimary} flex-1`}
                  >
                    {submitting
                      ? "Assigning..."
                      : `Assign ${selectedStaffIds.length || ""} Staff`}
                  </button>
                </div>
              </form>
            </Modal>
          )}
        </AnimatePresence>

        {/* NOTIFICATION */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: 25, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.96 }}
              className={`fixed bottom-6 right-5 z-[120] flex max-w-[calc(100vw-40px)] items-center gap-3 rounded-2xl border px-5 py-4 shadow-xl ${
                notice.type === "success"
                  ? "border-[#eadb9a] bg-white text-[#806300]"
                  : "border-[#d8d8cf] bg-white text-[#45463e]"
              }`}
            >
              {notice.type === "success" ? (
                <CheckCircle2 size={19} />
              ) : (
                <XCircle size={19} />
              )}

              <p className="text-sm font-semibold">{notice.message}</p>

              <button
                type="button"
                onClick={() => setNotice(null)}
                className="ml-2 opacity-70 transition hover:opacity-100"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
