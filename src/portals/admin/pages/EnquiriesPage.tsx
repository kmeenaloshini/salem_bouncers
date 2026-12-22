"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ENQUIRY_STATUSES,
  ENQUIRY_STATUS_LABELS,
  type EnquiryStatusValue,
} from "@/lib/enquiry-constants";
import type {
  AdminEnquiryDetail,
  AdminEnquiryListData,
  AdminEnquirySummary,
  ApiResponse,
} from "@/types/enquiry-api";
import { cn } from "@/utils/cn";

/* Palette: Royal Gold #E6B325 · Deep Gold #B8860B · Pure Black #111111 · Charcoal #292929 · Ash Grey #D6D6D6 · Ivory #FAF9F6 */

const PAGE_SIZE = 20;

/* ───────────────────────── helpers ───────────────────────── */

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "";
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return "";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

type SortKey = "newest" | "oldest" | "name-asc" | "name-desc" | "status";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name-asc", label: "Name A → Z" },
  { value: "name-desc", label: "Name Z → A" },
  { value: "status", label: "Status" },
];

/* ───────────────────────── icons ───────────────────────── */

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  phone:
    "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0",
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
  refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5L20 7",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  sort: "M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4",
  chat: "M4 5h16v11H8l-4 4z",
  hash: "M5 9h14M5 15h14M10 3 8 21M16 3l-2 18",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  filter: "M3 5h18l-7 8v6l-4-2v-4z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
} as const;

type IconName = keyof typeof PATHS;

function Icon({ n, size = 16, className }: { n: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d={PATHS[n]} />
    </svg>
  );
}

/* ───────────────────────── status badge ───────────────────────── */

const STATUS_STYLE: Record<EnquiryStatusValue, { pill: string; dot: string }> = {
  NEW: { pill: "bg-[#E6B325] text-[#111111]", dot: "bg-[#111111]" },
  IN_PROGRESS: { pill: "border border-[#B8860B] bg-[#E6B325]/15 text-[#111111]", dot: "bg-[#B8860B]" },
  CONTACTED: { pill: "bg-[#292929] text-[#FAF9F6]", dot: "bg-[#E6B325]" },
  RESOLVED: { pill: "bg-[#111111] text-[#E6B325]", dot: "bg-[#E6B325]" },
  CLOSED: { pill: "bg-[#D6D6D6] text-[#292929]", dot: "bg-[#292929]" },
  SPAM: { pill: "border border-red-300 bg-red-50 text-red-800", dot: "bg-red-600" },
};

function EnquiryStatusBadge({ status }: { status: string }) {
  const known = (ENQUIRY_STATUSES as readonly string[]).includes(status);
  const style = known
    ? STATUS_STYLE[status as EnquiryStatusValue]
    : { pill: "bg-[#D6D6D6] text-[#292929]", dot: "bg-[#292929]" };
  const label = known ? ENQUIRY_STATUS_LABELS[status as EnquiryStatusValue] : status;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        style.pill,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {label}
    </span>
  );
}

function NotifyBadge({ status }: { status: string }) {
  const failed = status === "FAILED" || status === "ABANDONED";
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        failed
          ? "bg-red-100 font-bold text-red-800"
          : status === "SENT"
            ? "border border-[#D6D6D6] bg-white text-[#292929]"
            : "border border-[#B8860B] text-[#B8860B]",
      )}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

/* ───────────────────────── small building blocks ───────────────────────── */

function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#E6B325] to-[#B8860B] font-bold text-[#111111] shadow-inner",
        size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm",
      )}
    >
      {initials(name)}
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "light",
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: IconName;
  tone?: "light" | "dark";
  children?: React.ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl sm:p-5",
        dark
          ? "border-[#292929] bg-[#292929] text-[#FAF9F6] shadow-[0_18px_36px_-22px_rgba(17,17,17,0.9)]"
          : "border-[#D6D6D6] bg-white text-[#111111] shadow-sm hover:shadow-[#B8860B]/15",
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]"
      />
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-xs font-semibold uppercase tracking-wider", dark ? "text-[#D6D6D6]" : "text-[#292929]/70")}>
          {label}
        </p>
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-xl transition group-hover:scale-110",
            dark ? "bg-[#111111] text-[#E6B325]" : "bg-[#FAF9F6] text-[#B8860B] ring-1 ring-[#D6D6D6]",
          )}
        >
          <Icon n={icon} size={18} />
        </span>
      </div>
      <p className="mt-3 font-display text-3xl leading-none sm:text-4xl">{value}</p>
      {hint && <p className={cn("mt-2 text-xs", dark ? "text-[#D6D6D6]" : "text-[#292929]/70")}>{hint}</p>}
      {children}
    </div>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#D6D6D6] bg-white p-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#111111] text-[#E6B325]">
        <Icon n={icon} size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#292929]/60">{label}</p>
        <div className="mt-0.5 break-words text-sm font-medium text-[#111111]">{children}</div>
      </div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm" aria-busy="true">
      <span className="sr-only">Loading enquiries…</span>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-[#D6D6D6]/70 p-4 last:border-0">
          <div className="h-10 w-10 animate-pulse rounded-full bg-[#D6D6D6]/70" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/3 animate-pulse rounded bg-[#D6D6D6]/70" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[#D6D6D6]/50" />
          </div>
          <div className="hidden h-6 w-20 animate-pulse rounded-full bg-[#D6D6D6]/70 sm:block" />
        </div>
      ))}
    </div>
  );
}

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-1";
const BTN_GOLD = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6B325] px-4 py-2.5 text-sm font-bold text-[#111111] shadow-md shadow-[#B8860B]/30 transition hover:bg-[#B8860B] hover:text-[#FAF9F6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#E6B325] disabled:hover:text-[#111111]",
  FOCUS,
);
const BTN_OUTLINE = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6D6D6] bg-white px-3.5 py-2 text-sm font-semibold text-[#111111] transition hover:border-[#B8860B] hover:bg-[#FAF9F6] hover:text-[#B8860B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  FOCUS,
);

/* ───────────────────────── page ───────────────────────── */

export default function EnquiriesPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminEnquiryListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSummary, setSelectedSummary] = useState<AdminEnquirySummary | null>(null);
  const [detail, setDetail] = useState<AdminEnquiryDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [drawerShown, setDrawerShown] = useState(false);

  const [nextStatus, setNextStatus] = useState<EnquiryStatusValue>("NEW");
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadList = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      try {
        const res = await fetch(`/api/admin/enquiries?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const json = (await res.json()) as ApiResponse<AdminEnquiryListData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load enquiries.");
        }
        setData(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load enquiries.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, debouncedSearch, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadList(controller.signal);
    return () => controller.abort();
  }, [loadList]);

  /* Drawer: slide in, lock body scroll, close on Escape. */
  const drawerOpen = Boolean(selectedSummary);

  const closeDrawer = useCallback(() => {
    setDrawerShown(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setSelectedSummary(null), 220);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const frame = requestAnimationFrame(() => {
      setDrawerShown(true);
      closeBtnRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen, closeDrawer]);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const openDetail = async (item: AdminEnquirySummary) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setSelectedSummary(item);
    setDetail(null);
    setDetailError(null);
    setStatusFeedback(null);
    setNextStatus(item.status as EnquiryStatusValue);
    setDetailLoading(true);

    try {
      const res = await fetch(`/api/admin/enquiries/${encodeURIComponent(item.id)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<AdminEnquiryDetail>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to load enquiry details.");
      }
      setDetail(json.data);
      setNextStatus(json.data.status as EnquiryStatusValue);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load enquiry details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!detail) return;
    setSavingStatus(true);
    setStatusFeedback(null);

    try {
      const res = await fetch(`/api/admin/enquiries/${encodeURIComponent(detail.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as ApiResponse<AdminEnquiryDetail>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to update status.");
      }
      setDetail(json.data);
      setSelectedSummary(json.data);
      setStatusFeedback({
        kind: "ok",
        text: `Status updated to ${ENQUIRY_STATUS_LABELS[json.data.status as EnquiryStatusValue] ?? json.data.status}.`,
      });
      void loadList();
    } catch (err) {
      setStatusFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to update status.",
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setPage(1);
  };

  const items = useMemo(() => data?.items ?? [], [data]);
  const totalCount = data?.counts.total ?? 0;
  const pendingCount = data?.counts.pending ?? 0;
  const pagination = data?.pagination ?? { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 };
  const hasFilters = Boolean(debouncedSearch) || statusFilter !== "ALL";
  const initialLoad = loading && !data;
  const pendingShare = totalCount > 0 ? Math.round((pendingCount / totalCount) * 100) : 0;

  /* The list API returns newest first; sorting here reorders the rows on the current page only. */
  const sortedItems = useMemo(() => {
    const list = [...items];
    const byDate = (a: AdminEnquirySummary, b: AdminEnquirySummary) =>
      new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
    switch (sortKey) {
      case "oldest":
        return list.sort(byDate);
      case "name-asc":
        return list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      case "name-desc":
        return list.sort((a, b) => b.fullName.localeCompare(a.fullName));
      case "status":
        return list.sort(
          (a, b) =>
            ENQUIRY_STATUSES.indexOf(a.status as EnquiryStatusValue) -
            ENQUIRY_STATUSES.indexOf(b.status as EnquiryStatusValue),
        );
      default:
        return list.sort((a, b) => byDate(b, a));
    }
  }, [items, sortKey]);

  const rangeStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const rangeEnd = Math.min(pagination.page * pagination.pageSize, pagination.total);

  return (
    <div className="-m-4 min-h-full bg-[#FAF9F6] p-4 text-[#111111] md:-m-8 md:p-8">
      {/* ── Header ── */}
      <header className="relative mb-6 overflow-hidden rounded-3xl bg-[#111111] text-[#FAF9F6] shadow-[0_24px_50px_-24px_rgba(17,17,17,0.85)]">
        <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-[#E6B325]/20" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-52 w-52 rounded-full border border-[#E6B325]/30" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#E6B325]/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 p-5 md:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E6B325]/40 px-3 py-1 text-xs font-semibold text-[#E6B325]">
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E6B325]" />
              Live from your database
            </p>
            <h1 className="mt-3 text-4xl text-[#FAF9F6] md:text-5xl">
              Contact Us <span className="text-[#E6B325]">Enquiries</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D6D6D6]">
              Review messages from the website, follow up with customers and keep every enquiry moving to resolution.
            </p>
          </div>
          <button type="button" onClick={() => void loadList()} disabled={loading} className={BTN_GOLD}>
            <Icon n="refresh" className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        <div aria-hidden="true" className="relative h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]">
          {loading && <span className="absolute inset-0 animate-pulse bg-[#FAF9F6]/60" />}
        </div>
      </header>

      {/* ── Stat cards ── */}
      <section aria-label="Enquiry statistics" className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="dark" icon="inbox" label="Total enquiries" value={initialLoad ? "—" : totalCount} hint="All enquiries received" />
        <StatCard icon="bell" label="New / Pending" value={initialLoad ? "—" : pendingCount} hint="Awaiting a first response" />
        <StatCard
          icon="trend"
          label="Pending share"
          value={initialLoad ? "—" : `${pendingShare}%`}
          hint="Of all enquiries"
        >
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#D6D6D6]" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B8860B] to-[#E6B325] transition-all duration-700"
              style={{ width: `${initialLoad ? 0 : pendingShare}%` }}
            />
          </div>
        </StatCard>
        <StatCard
          icon="filter"
          label={hasFilters ? "Matching filters" : "In this list"}
          value={initialLoad ? "—" : pagination.total}
          hint={hasFilters ? "Search / status applied" : "No filters applied"}
        />
      </section>

      {/* ── Toolbar ── */}
      <section
        aria-label="Search and filters"
        className="mt-6 rounded-2xl border border-[#D6D6D6] bg-white p-3 shadow-sm sm:p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Icon n="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8860B]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, mobile, email or reference"
              aria-label="Search enquiries"
              className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] py-2.5 pl-11 pr-3 text-sm text-[#111111] placeholder:text-[#292929]/50 transition focus:border-[#E6B325] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#E6B325]/20"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="relative flex-1 lg:flex-none">
              <span className="sr-only">Sort enquiries</span>
              <Icon n="sort" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#B8860B]" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort enquiries on this page"
                className="w-full cursor-pointer appearance-none rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] py-2.5 pl-9 pr-8 text-sm font-medium text-[#111111] transition focus:border-[#E6B325] focus:outline-none focus:ring-4 focus:ring-[#E6B325]/20 lg:w-44"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#292929]">▾</span>
            </label>
            {hasFilters && (
              <button type="button" className={BTN_OUTLINE} onClick={clearFilters}>
                <Icon n="close" size={14} />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Status filter chips */}
        <div
          role="group"
          aria-label="Filter by status"
          className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]"
        >
          {["ALL", ...ENQUIRY_STATUSES].map((s) => {
            const active = statusFilter === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatusFilter(s);
                  setPage(1);
                }}
                className={cn(
                  "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95",
                  FOCUS,
                  active
                    ? "border-[#111111] bg-[#111111] text-[#E6B325] shadow-md"
                    : "border-[#D6D6D6] bg-white text-[#292929] hover:border-[#B8860B] hover:text-[#B8860B]",
                )}
              >
                {s === "ALL" ? "All statuses" : ENQUIRY_STATUS_LABELS[s as EnquiryStatusValue]}
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Error ── */}
      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 text-red-800">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Icon n="alert" size={18} />
            {error}
          </p>
          <button type="button" className={BTN_OUTLINE} onClick={() => void loadList()}>
            <Icon n="refresh" size={14} />
            Retry
          </button>
        </div>
      )}

      {/* ── Loading ── */}
      {loading && !error && (
        <div className="mt-5">
          <SkeletonRows />
        </div>
      )}

      {/* ── Empty ── */}
      {!loading && !error && items.length === 0 && (
        <div className="mt-5 rounded-2xl border border-dashed border-[#B8860B]/50 bg-white p-10 text-center shadow-sm">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#111111] text-[#E6B325]">
            <Icon n="inbox" size={26} />
          </span>
          <p className="mt-4 text-base font-semibold">
            {hasFilters ? "No enquiries match your search or status filter." : "No Contact Us enquiries have been received yet."}
          </p>
          <p className="mt-1 text-sm text-[#292929]/70">
            {hasFilters ? "Try a different keyword or status." : "New enquiries from the website will appear here."}
          </p>
          {hasFilters && (
            <button type="button" className={cn(BTN_GOLD, "mt-4")} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ── List ── */}
      {!loading && !error && items.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="mt-5 hidden overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm xl:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#111111] text-[#FAF9F6]">
                    {["Customer", "Reference", "Mobile", "Email", "Submitted", "Status", ""].map((h, i) => (
                      <th key={i} scope="col" className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#E6B325]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => void openDetail(item)}
                      className="group cursor-pointer border-b border-[#D6D6D6]/70 transition last:border-0 odd:bg-white even:bg-[#FAF9F6]/60 hover:bg-[#E6B325]/10"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={item.fullName} />
                          <span className="font-semibold">{item.fullName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-md bg-[#292929] px-2 py-1 font-mono text-xs text-[#E6B325]">{item.referenceNumber}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#292929]">{item.normalizedPhone}</td>
                      <td className="max-w-[14rem] truncate px-4 py-3.5 text-[#292929]/80">{item.email ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="block text-[#292929]">{formatDate(item.submittedAt)}</span>
                        <span className="block text-xs text-[#292929]/60">{timeAgo(item.submittedAt)}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <EnquiryStatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          className={cn(BTN_OUTLINE, "group-hover:border-[#B8860B] group-hover:text-[#B8860B]")}
                          onClick={(e) => {
                            e.stopPropagation();
                            void openDetail(item);
                          }}
                        >
                          <Icon n="eye" size={15} />
                          View details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & tablet cards */}
          <div className="mt-5 grid gap-4 min-[640px]:grid-cols-2 xl:hidden">
            {sortedItems.map((item) => (
              <article
                key={item.id}
                className="group relative overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#B8860B] hover:shadow-lg hover:shadow-[#B8860B]/15"
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#E6B325] to-[#B8860B]" />
                <div className="flex items-start justify-between gap-3 pl-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={item.fullName} />
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold">{item.fullName}</h3>
                      <p className="truncate font-mono text-xs text-[#292929]/70">{item.referenceNumber}</p>
                    </div>
                  </div>
                  <EnquiryStatusBadge status={item.status} />
                </div>
                <dl className="mt-3 space-y-1.5 pl-2 text-sm text-[#292929]">
                  <div className="flex items-center gap-2">
                    <Icon n="phone" size={14} className="text-[#B8860B]" />
                    <dd>{item.normalizedPhone}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon n="mail" size={14} className="text-[#B8860B]" />
                    <dd className="truncate">{item.email ?? "No email provided"}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon n="clock" size={14} className="text-[#B8860B]" />
                    <dd>
                      {formatDate(item.submittedAt)}
                      {timeAgo(item.submittedAt) && <span className="text-[#292929]/60"> · {timeAgo(item.submittedAt)}</span>}
                    </dd>
                  </div>
                </dl>
                <button type="button" className={cn(BTN_OUTLINE, "ml-2 mt-4 w-[calc(100%-0.5rem)]")} onClick={() => void openDetail(item)}>
                  <Icon n="eye" size={15} />
                  View details
                </button>
              </article>
            ))}
          </div>

          {/* Pagination */}
          <nav aria-label="Pagination" className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#D6D6D6] bg-white p-3 shadow-sm sm:flex-row sm:px-4">
            <p className="text-sm text-[#292929]">
              Showing <strong className="text-[#111111]">{rangeStart}–{rangeEnd}</strong> of{" "}
              <strong className="text-[#111111]">{pagination.total}</strong> matching · Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                className={BTN_OUTLINE}
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <Icon n="left" size={15} />
                <span className="hidden sm:inline">Previous</span>
              </button>
              {pageList(pagination.page, pagination.totalPages).map((p, i) =>
                p === "…" ? (
                  <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-[#292929]/60">…</span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    aria-label={`Page ${p}`}
                    aria-current={p === pagination.page ? "page" : undefined}
                    className={cn(
                      "h-9 min-w-9 rounded-lg px-2 text-sm font-semibold transition active:scale-95",
                      FOCUS,
                      p === pagination.page
                        ? "bg-[#111111] text-[#E6B325] shadow-md"
                        : "text-[#292929] hover:bg-[#E6B325]/15 hover:text-[#B8860B]",
                    )}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                type="button"
                className={BTN_OUTLINE}
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <span className="hidden sm:inline">Next</span>
                <Icon n="right" size={15} />
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ── Detail drawer ── */}
      {selectedSummary && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex items-end justify-end bg-[#111111]/70 backdrop-blur-sm transition-opacity duration-200 sm:items-stretch",
            drawerShown ? "opacity-100" : "opacity-0",
          )}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="enquiry-drawer-title"
            className={cn(
              "flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#FAF9F6] shadow-2xl transition-transform duration-300 ease-out sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl",
              drawerShown ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full sm:translate-y-0",
            )}
          >
            {/* Drawer header */}
            <div className="relative overflow-hidden bg-[#111111] p-5 text-[#FAF9F6]">
              <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full border border-[#E6B325]/30" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={selectedSummary.fullName} size="lg" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-[#E6B325]">Enquiry {selectedSummary.referenceNumber}</p>
                    <h2 id="enquiry-drawer-title" className="truncate text-2xl text-[#FAF9F6]">
                      {selectedSummary.fullName}
                    </h2>
                  </div>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Close"
                  className={cn("rounded-lg p-2 text-[#D6D6D6] transition hover:bg-[#292929] hover:text-[#E6B325]", FOCUS)}
                >
                  <Icon n="close" size={18} />
                </button>
              </div>
              <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2">
                <EnquiryStatusBadge status={detail?.status ?? selectedSummary.status} />
                <span className="text-xs text-[#D6D6D6]">Submitted {formatDateTime(selectedSummary.submittedAt)}</span>
              </div>
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
            </div>

            {/* Drawer body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {detailLoading && (
                <div className="space-y-3" aria-busy="true">
                  <span className="sr-only">Loading enquiry details…</span>
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-[#D6D6D6]/60" />
                  ))}
                </div>
              )}

              {detailError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <Icon n="alert" size={16} className="mt-0.5" />
                  {detailError}
                </div>
              )}

              {detail && !detailLoading && (
                <>
                  {/* Quick actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <a href={`tel:${detail.normalizedPhone}`} className={BTN_GOLD}>
                      <Icon n="phone" size={15} />
                      Call
                    </a>
                    {detail.email ? (
                      <a href={`mailto:${detail.email}`} className={cn(BTN_OUTLINE, "!bg-[#111111] !text-[#E6B325] hover:!bg-[#292929]")}>
                        <Icon n="mail" size={15} />
                        Email
                      </a>
                    ) : (
                      <span className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#D6D6D6] bg-[#D6D6D6]/40 px-4 py-2.5 text-sm font-semibold text-[#292929]/50">
                        <Icon n="mail" size={15} />
                        No email
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <DetailRow icon="user" label="Full name">{detail.fullName}</DetailRow>
                    <DetailRow icon="hash" label="Reference">
                      <span className="font-mono">{detail.referenceNumber}</span>
                    </DetailRow>
                    <DetailRow icon="phone" label="Mobile number">
                      <a href={`tel:${detail.normalizedPhone}`} className="text-[#B8860B] underline underline-offset-2 hover:text-[#111111]">
                        {detail.normalizedPhone}
                      </a>
                    </DetailRow>
                    <DetailRow icon="mail" label="Email">
                      {detail.email ? (
                        <a href={`mailto:${detail.email}`} className="text-[#B8860B] underline underline-offset-2 hover:text-[#111111]">
                          {detail.email}
                        </a>
                      ) : (
                        "—"
                      )}
                    </DetailRow>
                    <DetailRow icon="globe" label="Country">
                      {detail.countryIso} ({detail.countryCallingCode.startsWith("+") ? "" : "+"}
                      {detail.countryCallingCode})
                    </DetailRow>
                  </div>

                  {/* Message */}
                  <div className="rounded-2xl border border-[#B8860B]/40 bg-white p-4 shadow-sm">
                    <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B8860B]">
                      <Icon n="chat" size={14} />
                      Message
                    </p>
                    {detail.message ? (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#111111]">{detail.message}</p>
                    ) : (
                      <p className="mt-2 text-sm text-[#292929]/60">No message provided.</p>
                    )}
                  </div>

                  {/* Consent & delivery */}
                  <div className="grid gap-2 min-[420px]:grid-cols-2">
                    <DetailRow icon="shield" label="Consent">
                      {detail.consentGiven ? "Given" : "Not given"}
                      <span className="block text-xs font-normal text-[#292929]/70">
                        {formatDateTime(detail.consentGivenAt)} · v{detail.consentVersion}
                      </span>
                    </DetailRow>
                    <DetailRow icon="bell" label="Team notification">
                      <NotifyBadge status={detail.notificationStatus} />
                      <span className="mt-1 block text-xs font-normal text-[#292929]/70">
                        Status changed {formatDateTime(detail.statusUpdatedAt)}
                      </span>
                    </DetailRow>
                  </div>

                  {/* Status update */}
                  <div className="rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm">
                    <p id="enquiry-status-label" className="text-sm font-bold">Update status</p>
                    <div role="radiogroup" aria-labelledby="enquiry-status-label" className="mt-3 grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
                      {ENQUIRY_STATUSES.map((s) => {
                        const selected = nextStatus === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={savingStatus}
                            onClick={() => setNextStatus(s)}
                            className={cn(
                              "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-60",
                              FOCUS,
                              selected
                                ? "border-[#E6B325] bg-[#111111] text-[#E6B325] shadow-md"
                                : "border-[#D6D6D6] bg-[#FAF9F6] text-[#292929] hover:border-[#B8860B] hover:text-[#B8860B]",
                            )}
                          >
                            {selected && <Icon n="check" size={13} />}
                            {ENQUIRY_STATUS_LABELS[s]}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      className={cn(BTN_GOLD, "mt-3 w-full")}
                      disabled={savingStatus || nextStatus === detail.status}
                      onClick={() => void handleStatusUpdate()}
                    >
                      {savingStatus ? "Saving…" : "Save status"}
                    </button>
                    {statusFeedback && (
                      <p
                        role="status"
                        className={cn(
                          "mt-3 flex items-center gap-2 rounded-lg p-2.5 text-xs font-semibold",
                          statusFeedback.kind === "ok" ? "bg-[#111111] text-[#E6B325]" : "bg-red-100 text-red-800",
                        )}
                      >
                        <Icon n={statusFeedback.kind === "ok" ? "check" : "alert"} size={14} />
                        {statusFeedback.text}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}