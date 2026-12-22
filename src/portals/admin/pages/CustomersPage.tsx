"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
} from "@/lib/booking-constants";
import { formatIstDateTime } from "@/lib/booking-interval";
import { ENQUIRY_STATUSES, ENQUIRY_STATUS_LABELS, type EnquiryStatusValue } from "@/lib/enquiry-constants";
import { StatusPill } from "@/portals/admin/components/bookings/bookingUi";
import type {
  AdminCustomerDetail,
  AdminCustomerListData,
  AdminCustomerSummary,
} from "@/types/booking-api";
import type { AdminEnquiryListData, AdminEnquirySummary, ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { inr } from "@/utils/format";

/* Palette: Royal Gold #E6B325 · Deep Gold #B8860B · Pure Black #111111 · Charcoal #292929 · Ash Grey #D6D6D6 · Ivory #FAF9F6 */

const PAGE_SIZE = 20;

type SortValue = "latestActivity:desc" | "latestActivity:asc" | "bookingCount:desc" | "bookingCount:asc";

const SORT_OPTIONS: { value: SortValue; label: string }[] = [
  { value: "latestActivity:desc", label: "Latest activity (newest)" },
  { value: "latestActivity:asc", label: "Latest activity (oldest)" },
  { value: "bookingCount:desc", label: "Most bookings" },
  { value: "bookingCount:asc", label: "Fewest bookings" },
];

/* ───────────────────────── helpers ───────────────────────── */

function fmt(iso: string | null): string {
  return iso ? formatIstDateTime(new Date(iso)) : "—";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : (parts[0][1] ?? "");
  return (first + second).toUpperCase();
}

function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const keep = new Set([1, total, current, current - 1, current + 1]);
  const sorted = [...keep].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/* ───────────────────────── icons ───────────────────────── */

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  phone:
    "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  users: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5L20 7",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
  refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  sort: "M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  rupee: "M6 4h12M6 9h12M9 4c5 0 7 2 7 5s-2 5-7 5l7 6",
  layers: "M12 3 3 8l9 5 9-5zM3 13l9 5 9-5",
  package: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  chat: "M4 5h16v11H8l-4 4z",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  hash: "M5 9h14M5 15h14M10 3 8 21M16 3l-2 18",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 8v4l3 2",
  filter: "M3 5h18l-7 8v6l-4-2v-4z",
  inbox:
    "M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z",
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

/* ───────────────────────── tokens & small blocks ───────────────────────── */

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-1";
const BTN_GOLD = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6B325] px-4 py-2.5 text-sm font-bold text-[#111111] shadow-md shadow-[#B8860B]/30 transition hover:bg-[#B8860B] hover:text-[#FAF9F6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#E6B325] disabled:hover:text-[#111111]",
  FOCUS,
);
const BTN_OUTLINE = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6D6D6] bg-white px-3.5 py-2 text-sm font-semibold text-[#111111] transition hover:border-[#B8860B] hover:bg-[#FAF9F6] hover:text-[#B8860B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  FOCUS,
);
const FIELD =
  "w-full rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] py-2.5 text-sm text-[#111111] transition focus:border-[#E6B325] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#E6B325]/20";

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

const ENQUIRY_PILL: Record<string, string> = {
  NEW: "bg-[#E6B325] text-[#111111]",
  IN_PROGRESS: "border border-[#B8860B] bg-[#E6B325]/15 text-[#111111]",
  CONTACTED: "bg-[#292929] text-[#FAF9F6]",
  RESOLVED: "bg-[#111111] text-[#E6B325]",
  CLOSED: "bg-[#D6D6D6] text-[#292929]",
  SPAM: "border border-red-300 bg-red-50 text-red-800",
};

function EnquiryPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        ENQUIRY_PILL[status] ?? "bg-[#D6D6D6] text-[#292929]",
      )}
    >
      {ENQUIRY_STATUS_LABELS[status as EnquiryStatusValue] ?? status}
    </span>
  );
}

function CountPill({ value, icon, label }: { value: number; icon: IconName; label: string }) {
  return (
    <span
      title={label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold",
        value > 0 ? "bg-[#111111] text-[#E6B325]" : "bg-[#D6D6D6]/70 text-[#292929]/70",
      )}
    >
      <Icon n={icon} size={12} />
      {value}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "light",
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: IconName;
  tone?: "light" | "dark";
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
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-xs font-semibold uppercase tracking-wider", dark ? "text-[#D6D6D6]" : "text-[#292929]/70")}>{label}</p>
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
      <p className={cn("mt-2 text-xs", dark ? "text-[#D6D6D6]" : "text-[#292929]/70")}>{hint}</p>
    </div>
  );
}

function InfoRow({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-xs text-[#292929]">
      <Icon n={icon} size={14} className="mt-0.5 text-[#B8860B]" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm" aria-busy="true">
      <span className="sr-only">Loading customer directory…</span>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-[#D6D6D6]/70 p-4 last:border-0">
          <div className="h-10 w-10 animate-pulse rounded-full bg-[#D6D6D6]/70" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/3 animate-pulse rounded bg-[#D6D6D6]/70" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[#D6D6D6]/50" />
          </div>
          <div className="hidden h-6 w-24 animate-pulse rounded-full bg-[#D6D6D6]/70 sm:block" />
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── list sections (Bookings / Enquiries) ───────────────────────── */

function ListSection({
  id,
  icon,
  title,
  count,
  children,
}: {
  id: string;
  icon: IconName;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 bg-[#292929] px-4 py-3 text-[#FAF9F6]">
        <h2 id={id} className="flex items-center gap-2 !text-xl text-[#FAF9F6]">
          <Icon n={icon} size={18} className="text-[#E6B325]" />
          {title}
        </h2>
        <span className="rounded-full bg-[#E6B325] px-2.5 py-0.5 text-xs font-bold text-[#111111]">{count}</span>
      </div>
      {children}
    </section>
  );
}

const TH = "whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#E6B325]";
const ROW =
  "group cursor-pointer border-b border-[#D6D6D6]/70 transition last:border-0 odd:bg-white even:bg-[#FAF9F6]/60 hover:bg-[#E6B325]/10";
const CARD =
  "relative overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white p-4 transition duration-300 hover:-translate-y-0.5 hover:border-[#B8860B] hover:shadow-lg hover:shadow-[#B8860B]/15";

function DetailsButton({ onClick }: { onClick: (e: React.MouseEvent) => void }) {
  return (
    <button type="button" className={BTN_OUTLINE} onClick={onClick}>
      <Icon n="eye" size={15} />
      Details
    </button>
  );
}

/** Booking reference(s) of a customer: latest first. undefined = still loading, null = could not be loaded. */
function RefCell({ refs }: { refs: string[] | null | undefined }) {
  if (refs === undefined) {
    return <span className="inline-block h-5 w-20 animate-pulse rounded-md bg-[#D6D6D6]/70" role="status" aria-label="Loading reference" />;
  }
  if (refs === null || refs.length === 0) return <span className="text-xs text-[#292929]/60">—</span>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="whitespace-nowrap rounded-md bg-[#292929] px-2 py-1 font-mono text-xs text-[#E6B325]">{refs[0]}</span>
      {refs.length > 1 && (
        <span
          title={refs.join(", ")}
          className="whitespace-nowrap rounded-md border border-[#B8860B] bg-[#E6B325]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#111111]"
        >
          +{refs.length - 1} more
        </span>
      )}
    </div>
  );
}

function BookingsList({
  items,
  onOpen,
  refs,
}: {
  items: AdminCustomerSummary[];
  onOpen: (c: AdminCustomerSummary) => void;
  refs: Record<string, string[] | null>;
}) {
  if (items.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-[#292929]/70">No bookings match the current search or filters.</p>;
  }
  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#111111]">
              {["Customer", "Phone", "Mail", "Reference", "Bookings", "Latest Booking", "Latest Status", ""].map((h, i) => (
                <th key={i} scope="col" className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} onClick={() => onOpen(c)} className={ROW}>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Avatar name={c.fullName} />
                    <p className="font-semibold text-[#111111]">{c.fullName}</p>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                  <a
                    href={`tel:${c.normalizedPhone}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-medium text-[#B8860B] underline-offset-2 hover:text-[#111111] hover:underline"
                  >
                    {c.normalizedPhone}
                  </a>
                </td>
                <td className="max-w-[14rem] truncate px-4 py-3.5 text-xs">
                  {c.email ? (
                    <a
                      href={`mailto:${c.email}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#B8860B] underline-offset-2 hover:text-[#111111] hover:underline"
                    >
                      {c.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <RefCell refs={refs[c.id]} />
                </td>
                <td className="px-4 py-3.5">
                  <CountPill value={c.totalBookings} icon="calendar" label="bookings" />
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#292929]/80">{fmt(c.mostRecentBookingAt)}</td>
                <td className="px-4 py-3.5 text-xs">{c.latestBookingStatus ? <StatusPill status={c.latestBookingStatus} /> : "—"}</td>
                <td className="px-4 py-3.5 text-right">
                  <DetailsButton
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(c);
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 p-3 min-[640px]:grid-cols-2 xl:hidden">
        {items.map((c) => (
          <article key={c.id} className={CARD}>
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#E6B325] to-[#B8860B]" />
            <div className="flex items-start justify-between gap-3 pl-2">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={c.fullName} />
                <div className="min-w-0">
                  <h3 className="truncate !text-base !normal-case !tracking-normal font-sans font-semibold">{c.fullName}</h3>
                  <a href={`tel:${c.normalizedPhone}`} className="text-xs font-medium text-[#B8860B] hover:underline">
                    {c.normalizedPhone}
                  </a>
                </div>
              </div>
              {c.latestBookingStatus && <StatusPill status={c.latestBookingStatus} />}
            </div>
            <div className="mt-3 space-y-1.5 pl-2">
              <InfoRow icon="mail">
                {c.email ? (
                  <a href={`mailto:${c.email}`} className="text-[#B8860B] hover:underline">
                    {c.email}
                  </a>
                ) : (
                  "No email provided"
                )}
              </InfoRow>
              <InfoRow icon="hash">
                <RefCell refs={refs[c.id]} />
              </InfoRow>
              <InfoRow icon="calendar">Latest booking: {fmt(c.mostRecentBookingAt)}</InfoRow>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 pl-2">
              <CountPill value={c.totalBookings} icon="calendar" label="bookings" />
              <DetailsButton onClick={() => onOpen(c)} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/** Customer id used by /api/admin/customers/[id]: base64url of the normalized phone (same rule as the server). */
function customerIdFromPhone(phone: string): string {
  return btoa(phone).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function StatusChips({
  label,
  ariaLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="border-b border-[#D6D6D6]/70 bg-[#FAF9F6] px-3 py-3 sm:px-4">
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#292929]/70">
        <Icon n="filter" size={12} className="text-[#B8860B]" />
        {label}
      </p>
      <div role="group" aria-label={ariaLabel} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.value)}
              className={cn(
                "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95",
                FOCUS,
                active
                  ? "border-[#111111] bg-[#111111] text-[#E6B325] shadow-md"
                  : "border-[#D6D6D6] bg-white text-[#292929] hover:border-[#B8860B] hover:text-[#B8860B]",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Pager({
  pagination,
  noun,
  onPage,
}: {
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  noun: string;
  onPage: (page: number) => void;
}) {
  if (pagination.totalPages <= 1) return null;
  const start = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const end = Math.min(pagination.page * pagination.pageSize, pagination.total);
  return (
    <nav aria-label={`${noun} pagination`} className="flex flex-col items-center justify-between gap-3 border-t border-[#D6D6D6] bg-white p-3 sm:flex-row sm:px-4">
      <p className="text-sm text-[#292929]">
        Showing <strong className="text-[#111111]">{start}–{end}</strong> of{" "}
        <strong className="text-[#111111]">{pagination.total}</strong> {noun} · Page {pagination.page} of {pagination.totalPages}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" className={BTN_OUTLINE} disabled={pagination.page <= 1} onClick={() => onPage(Math.max(1, pagination.page - 1))} aria-label="Previous page">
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
              onClick={() => onPage(p)}
              aria-label={`Page ${p}`}
              aria-current={p === pagination.page ? "page" : undefined}
              className={cn(
                "h-9 min-w-9 rounded-lg px-2 text-sm font-semibold transition active:scale-95",
                FOCUS,
                p === pagination.page ? "bg-[#111111] text-[#E6B325] shadow-md" : "text-[#292929] hover:bg-[#E6B325]/15 hover:text-[#B8860B]",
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
          onClick={() => onPage(pagination.page + 1)}
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <Icon n="right" size={15} />
        </button>
      </div>
    </nav>
  );
}

function EnquiriesList({ items, onOpen }: { items: AdminEnquirySummary[]; onOpen: (e: AdminEnquirySummary) => void }) {
  if (items.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-[#292929]/70">No enquiries match the current search or status filter.</p>;
  }
  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#111111]">
              {["Customer", "Phone", "Email", "Reference", "Submitted", "Status", ""].map((h, i) => (
                <th key={i} scope="col" className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id} onClick={() => onOpen(e)} className={ROW}>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Avatar name={e.fullName} />
                    <p className="font-semibold text-[#111111]">{e.fullName}</p>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                  <a
                    href={`tel:${e.normalizedPhone}`}
                    onClick={(ev) => ev.stopPropagation()}
                    className="font-medium text-[#B8860B] underline-offset-2 hover:text-[#111111] hover:underline"
                  >
                    {e.normalizedPhone}
                  </a>
                </td>
                <td className="max-w-[16rem] truncate px-4 py-3.5 text-xs">
                  {e.email ? (
                    <a
                      href={`mailto:${e.email}`}
                      onClick={(ev) => ev.stopPropagation()}
                      className="text-[#B8860B] underline-offset-2 hover:text-[#111111] hover:underline"
                    >
                      {e.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <span className="rounded-md bg-[#292929] px-2 py-1 font-mono text-xs text-[#E6B325]">{e.referenceNumber}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#292929]/80">{formatIstDateTime(new Date(e.submittedAt))}</td>
                <td className="px-4 py-3.5">
                  <EnquiryPill status={e.status} />
                </td>
                <td className="px-4 py-3.5 text-right">
                  <DetailsButton
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onOpen(e);
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 p-3 min-[640px]:grid-cols-2 xl:hidden">
        {items.map((e) => (
          <article key={e.id} className={CARD}>
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#E6B325] to-[#B8860B]" />
            <div className="flex items-start justify-between gap-3 pl-2">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={e.fullName} />
                <div className="min-w-0">
                  <h3 className="truncate !text-base !normal-case !tracking-normal font-sans font-semibold">{e.fullName}</h3>
                  <a href={`tel:${e.normalizedPhone}`} className="text-xs font-medium text-[#B8860B] hover:underline">
                    {e.normalizedPhone}
                  </a>
                </div>
              </div>
              <EnquiryPill status={e.status} />
            </div>
            <div className="mt-3 space-y-1.5 pl-2">
              <InfoRow icon="mail">
                {e.email ? (
                  <a href={`mailto:${e.email}`} className="text-[#B8860B] hover:underline">
                    {e.email}
                  </a>
                ) : (
                  "No email provided"
                )}
              </InfoRow>
              <InfoRow icon="hash">
                <span className="font-mono">{e.referenceNumber}</span>
              </InfoRow>
              <InfoRow icon="clock">Submitted: {formatIstDateTime(new Date(e.submittedAt))}</InfoRow>
            </div>
            <div className="mt-4 flex justify-end pl-2">
              <DetailsButton onClick={() => onOpen(e)} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/* ───────────────────────── page ───────────────────────── */

export default function CustomersPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<"latestActivity" | "bookingCount">("latestActivity");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminCustomerListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* Enquiries table: its own status filter, page and data (GET /api/admin/enquiries), independent of the booking filters. */
  const [enquiryStatus, setEnquiryStatus] = useState<string>("ALL");
  const [enquiryPage, setEnquiryPage] = useState(1);
  const [enquiryData, setEnquiryData] = useState<AdminEnquiryListData | null>(null);
  const [enquiryLoading, setEnquiryLoading] = useState(true);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminCustomerSummary | null>(null);
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [expandedBookings, setExpandedBookings] = useState<Set<string>>(() => new Set());
  const [drawerShown, setDrawerShown] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
      setEnquiryPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCustomers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      try {
        const res = await fetch(`/api/admin/customers?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const json = (await res.json()) as ApiResponse<AdminCustomerListData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load customers.");
        }
        setData(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load customers.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, debouncedSearch, statusFilter, fromDate, toDate, sortBy, sortOrder],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCustomers(controller.signal);
    return () => controller.abort();
  }, [loadCustomers]);

  const loadEnquiries = useCallback(
    async (signal?: AbortSignal) => {
      setEnquiryLoading(true);
      setEnquiryError(null);
      const params = new URLSearchParams({
        page: String(enquiryPage),
        pageSize: String(PAGE_SIZE),
      });
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (enquiryStatus !== "ALL") params.set("status", enquiryStatus);

      try {
        const res = await fetch(`/api/admin/enquiries?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const json = (await res.json()) as ApiResponse<AdminEnquiryListData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load enquiries.");
        }
        setEnquiryData(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setEnquiryError(err instanceof Error ? err.message : "Failed to load enquiries.");
      } finally {
        if (!signal?.aborted) setEnquiryLoading(false);
      }
    },
    [enquiryPage, debouncedSearch, enquiryStatus],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadEnquiries(controller.signal);
    return () => controller.abort();
  }, [loadEnquiries]);

  /* Drawer behaviour */
  const drawerOpen = Boolean(selected);

  const closeDrawer = useCallback(() => {
    setDrawerShown(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setSelected(null), 220);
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

  const openCustomer = async (item: AdminCustomerSummary) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setSelected(item);
    setDetail(null);
    setDetailError(null);
    setExpandedBookings(new Set());
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(item.id)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<AdminCustomerDetail>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to load customer history.");
      }
      setDetail(json.data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load customer history.");
    } finally {
      setDetailLoading(false);
    }
  };

  const openEnquiryCustomer = (e: AdminEnquirySummary) => {
    const existing = (data?.items ?? []).find((c) => c.normalizedPhone === e.normalizedPhone);
    void openCustomer(
      existing ?? {
        id: customerIdFromPhone(e.normalizedPhone),
        fullName: e.fullName,
        normalizedPhone: e.normalizedPhone,
        email: e.email,
        totalBookings: 0,
        totalEnquiries: 0,
        mostRecentBookingAt: null,
        mostRecentEnquiryAt: e.submittedAt,
        latestBookingStatus: null,
        latestActivityAt: e.submittedAt,
        hasSharedEmailConflict: false,
      },
    );
  };

  const clearFilters = () => {
    setEnquiryStatus("ALL");
    setEnquiryPage(1);
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const items = useMemo(() => data?.items ?? [], [data]);
  const pagination = data?.pagination ?? { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 };
  const hasCustomerFilters = Boolean(debouncedSearch) || statusFilter !== "ALL" || Boolean(fromDate) || Boolean(toDate);
  const hasFilters = hasCustomerFilters || enquiryStatus !== "ALL";
  const initialLoad = loading && !data;
  /* Bookings table: customers on this page who have bookings. */
  const bookingItems = useMemo(() => items.filter((c) => c.totalBookings > 0), [items]);

  /* Booking references per listed customer, read from the existing customer-detail API (a few requests at a time). */
  const [bookingRefs, setBookingRefs] = useState<Record<string, string[] | null>>({});
  useEffect(() => {
    if (bookingItems.length === 0) return;
    const controller = new AbortController();
    const queue = bookingItems.map((c) => c.id);

    const worker = async () => {
      while (queue.length > 0 && !controller.signal.aborted) {
        const id = queue.shift() as string;
        try {
          const res = await fetch(`/api/admin/customers/${encodeURIComponent(id)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const json = (await res.json()) as ApiResponse<AdminCustomerDetail>;
          if (!res.ok || !json.success) throw new Error("Failed to load booking references.");
          const refs = json.data.bookings.map((b) => b.referenceNumber);
          if (!controller.signal.aborted) setBookingRefs((prev) => ({ ...prev, [id]: refs }));
        } catch {
          if (controller.signal.aborted) return;
          /* Keep a previously loaded value; otherwise mark as unavailable. */
          setBookingRefs((prev) => (id in prev ? prev : { ...prev, [id]: null }));
        }
      }
    };

    void Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
    return () => controller.abort();
  }, [bookingItems]);

  /* Page-level figures, computed only from the rows returned by the API. */
  const pageBookings = items.reduce((n, c) => n + c.totalBookings, 0);
  const pageEnquiries = items.reduce((n, c) => n + c.totalEnquiries, 0);
  const repeatCustomers = items.filter((c) => c.totalBookings > 1).length;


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
              <span className="text-[#E6B325]">Customers</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D6D6D6]">
              Aggregated deterministically from bookings and enquiries by normalized phone number.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadCustomers();
              void loadEnquiries();
            }}
            disabled={loading || enquiryLoading}
            className={BTN_GOLD}
          >
            <Icon n="refresh" className={loading || enquiryLoading ? "animate-spin" : ""} />
            {loading || enquiryLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        <div aria-hidden="true" className="relative h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]">
          {loading && <span className="absolute inset-0 animate-pulse bg-[#FAF9F6]/60" />}
        </div>
      </header>

      {/* ── Stat cards ── */}
      <section aria-label="Customer statistics" className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="dark"
          icon="users"
          label={hasCustomerFilters ? "Matching customers" : "Total customers"}
          value={initialLoad ? "—" : pagination.total}
          hint={hasCustomerFilters ? "Search / filters applied" : "Unique phone numbers"}
        />
        <StatCard icon="calendar" label="Bookings" value={initialLoad ? "—" : pageBookings} hint="Across customers on this page" />
        <StatCard icon="chat" label="Enquiries" value={initialLoad ? "—" : pageEnquiries} hint="Across customers on this page" />
        <StatCard icon="trend" label="Repeat customers" value={initialLoad ? "—" : repeatCustomers} hint="2+ bookings, on this page" />
      </section>

      {/* ── Messages ── */}
      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 text-red-800">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Icon n="alert" size={18} />
            {error}
          </p>
          <button type="button" className={BTN_OUTLINE} onClick={() => void loadCustomers()}>
            <Icon n="refresh" size={14} />
            Retry
          </button>
        </div>
      )}

      {/* ── Toolbar ── */}
      <section aria-label="Search and filters" className="mt-6 rounded-2xl border border-[#D6D6D6] bg-white p-3 shadow-sm sm:p-4">
        <div className="relative">
          <Icon n="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8860B]" />
          <input
            type="search"
            className={cn(FIELD, "pl-11 pr-3 placeholder:text-[#292929]/50")}
            placeholder="Search name, phone, or email..."
            aria-label="Search customers"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="mt-3 grid gap-3 border-t border-[#D6D6D6]/70 pt-3 min-[560px]:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_auto]">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#292929]/70">Activity from</span>
            <input
              type="date"
              className={cn(FIELD, "px-3")}
              aria-label="Activity from"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#292929]/70">Activity to</span>
            <input
              type="date"
              className={cn(FIELD, "px-3")}
              aria-label="Activity to"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="relative block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#292929]/70">Sort by</span>
            <Icon n="sort" size={16} className="pointer-events-none absolute bottom-3 left-3 text-[#B8860B]" />
            <select
              className={cn(FIELD, "cursor-pointer appearance-none pl-9 pr-8 font-medium")}
              aria-label="Sort customers"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split(":") as ["latestActivity" | "bookingCount", "asc" | "desc"];
                setSortBy(by);
                setSortOrder(order);
                setPage(1);
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 text-xs text-[#292929]">▾</span>
          </label>
          {hasFilters && (
            <div className="flex items-end">
              <button type="button" className={cn(BTN_OUTLINE, "w-full lg:w-auto")} onClick={clearFilters}>
                <Icon n="close" size={14} />
                Clear
              </button>
            </div>
          )}
        </div>
        <p className="mt-3 text-[11px] text-[#292929]/70">
          Search applies to both tables. Date range and sort apply to Bookings. Each table has its own status filter.
        </p>
      </section>

      {/* ── Bookings & Enquiries ── */}
      <div className="mt-6 space-y-6">
        {/* Bookings */}
        <ListSection id="customers-bookings-title" icon="calendar" title="Bookings" count={bookingItems.length}>
          <StatusChips
            label="Booking status"
            ariaLabel="Filter by booking status"
            value={statusFilter}
            options={[
              { value: "ALL", label: "All booking statuses" },
              ...BOOKING_STATUSES.map((st) => ({ value: st, label: BOOKING_STATUS_LABELS[st] })),
            ]}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          />
          <div className={cn("transition-opacity", loading && !initialLoad && "pointer-events-none opacity-60")} aria-busy={loading}>
            {initialLoad ? (
              <div className="p-3">
                <SkeletonRows />
              </div>
            ) : error && !data ? null : (
              <BookingsList items={bookingItems} onOpen={(c) => void openCustomer(c)} refs={bookingRefs} />
            )}
          </div>
          <Pager pagination={pagination} noun="customers" onPage={setPage} />
        </ListSection>

        {/* Enquiries */}
        <ListSection id="customers-enquiries-title" icon="chat" title="Enquiries" count={enquiryData?.pagination.total ?? 0}>
          <StatusChips
            label="Enquiry status"
            ariaLabel="Filter by enquiry status"
            value={enquiryStatus}
            options={[
              { value: "ALL", label: "All statuses" },
              ...ENQUIRY_STATUSES.map((st) => ({ value: st, label: ENQUIRY_STATUS_LABELS[st] })),
            ]}
            onChange={(v) => {
              setEnquiryStatus(v);
              setEnquiryPage(1);
            }}
          />
          {enquiryError && (
            <div role="alert" className="m-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-3 text-red-800">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Icon n="alert" size={16} />
                {enquiryError}
              </p>
              <button type="button" className={BTN_OUTLINE} onClick={() => void loadEnquiries()}>
                <Icon n="refresh" size={14} />
                Retry
              </button>
            </div>
          )}
          <div className={cn("transition-opacity", enquiryLoading && enquiryData && "pointer-events-none opacity-60")} aria-busy={enquiryLoading}>
            {enquiryLoading && !enquiryData ? (
              <div className="p-3">
                <SkeletonRows />
              </div>
            ) : enquiryError && !enquiryData ? null : (
              <EnquiriesList items={enquiryData?.items ?? []} onOpen={openEnquiryCustomer} />
            )}
          </div>
          {enquiryData && <Pager pagination={enquiryData.pagination} noun="enquiries" onPage={setEnquiryPage} />}
        </ListSection>
      </div>

      {/* ── Detail drawer ── */}
      {selected && (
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
            aria-labelledby="customer-drawer-title"
            className={cn(
              "flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#FAF9F6] shadow-2xl transition-transform duration-300 ease-out sm:max-h-none sm:max-w-3xl sm:rounded-none lg:max-w-5xl sm:rounded-l-3xl",
              drawerShown ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full sm:translate-y-0",
            )}
          >
            {/* Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#111111] p-5 text-[#FAF9F6]">
              <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full border border-[#E6B325]/30" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={selected.fullName} size="lg" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#E6B325]">Customer Details</p>
                    <h2 id="customer-drawer-title" className="truncate !text-2xl text-[#FAF9F6]">
                      {selected.fullName}
                    </h2>
                    <p className="text-xs text-[#D6D6D6]">{selected.normalizedPhone}</p>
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
              <div className="relative mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#292929] bg-[#292929]/70 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D6D6D6]">Bookings</p>
                  <p className="font-display text-2xl text-[#E6B325]">{detail?.totalBookings ?? selected.totalBookings}</p>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#292929]/70 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D6D6D6]">Enquiries</p>
                  <p className="font-display text-2xl text-[#E6B325]">{detail?.totalEnquiries ?? selected.totalEnquiries}</p>
                </div>
              </div>
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {detailLoading && (
                <div className="space-y-3" aria-busy="true">
                  <span className="sr-only">Loading history…</span>
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-20 animate-pulse rounded-2xl bg-[#D6D6D6]/60" />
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
                  {/* Contact */}
                  <div className="rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm">
                    <p className="font-bold text-[#111111]">{detail.fullName}</p>
                    <div className="mt-3 space-y-2">
                      <InfoRow icon="phone">
                        Phone:{" "}
                        <a href={`tel:${detail.normalizedPhone}`} className="font-medium text-[#B8860B] underline underline-offset-2 hover:text-[#111111]">
                          {detail.normalizedPhone}
                        </a>
                      </InfoRow>
                      <InfoRow icon="mail">
                        Email:{" "}
                        {detail.primaryEmail ? (
                          <a href={`mailto:${detail.primaryEmail}`} className="font-medium text-[#B8860B] underline underline-offset-2 hover:text-[#111111]">
                            {detail.primaryEmail}
                          </a>
                        ) : (
                          "Not provided"
                        )}
                      </InfoRow>
                      {detail.alternateEmails.length > 0 && (
                        <InfoRow icon="users">Other emails on this phone: {detail.alternateEmails.join(", ")}</InfoRow>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <a href={`tel:${detail.normalizedPhone}`} className={BTN_GOLD}>
                        <Icon n="phone" size={15} />
                        Call
                      </a>
                      {detail.primaryEmail ? (
                        <a href={`mailto:${detail.primaryEmail}`} className={cn(BTN_OUTLINE, "!bg-[#111111] !text-[#E6B325] hover:!bg-[#292929]")}>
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
                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#B8860B]/40 bg-[#E6B325]/10 p-2.5 text-[11px] text-[#292929]">
                      <Icon n="info" size={14} className="mt-0.5 text-[#B8860B]" />
                      {detail.matchingRuleNote}
                    </p>
                  </div>

                  {/* ── Bookings table ── */}
                  <section aria-labelledby="customer-bookings-title" className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm">
                    <div className="flex items-center justify-between gap-2 bg-[#292929] px-4 py-3 text-[#FAF9F6]">
                      <h3 id="customer-bookings-title" className="flex items-center gap-2 !text-lg text-[#FAF9F6]">
                        <Icon n="calendar" size={16} className="text-[#E6B325]" />
                        Bookings
                      </h3>
                      <span className="rounded-full bg-[#E6B325] px-2.5 py-0.5 text-xs font-bold text-[#111111]">{detail.totalBookings}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[980px] text-left text-xs">
                        <thead>
                          <tr className="bg-[#111111]">
                            {["Booking", "Event", "Venue", "Services", "Requested", "Quotation", "Assigned staff", "Status", "History"].map((h, i) => (
                              <th
                                key={h}
                                scope="col"
                                className={cn(
                                  "whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#E6B325]",
                                  i === 0 && "sticky left-0 z-10 bg-[#111111]",
                                )}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {detail.bookings.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="px-4 py-8 text-center text-sm text-[#292929]/70">
                                No bookings for this customer.
                              </td>
                            </tr>
                          ) : (
                            detail.bookings.map((b) => {
                              const activeAssigned = (detail.assignmentsByBookingId[b.id] ?? []).filter((a) => a.status === "ACTIVE");
                              const open = expandedBookings.has(b.id);
                              const hasHistory = b.statusHistory.length > 0;
                              return (
                                <Fragment key={b.id}>
                                  <tr className="border-b border-[#D6D6D6]/70 bg-white align-top transition even:bg-[#FAF9F6] hover:bg-[#E6B325]/10">
                                    <td className="sticky left-0 z-[1] bg-inherit px-3 py-3">
                                      <p className="font-mono text-xs font-bold text-[#111111]">{b.referenceNumber}</p>
                                      <p className="mt-0.5 text-[#292929]/80">{b.eventType}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3 text-[#292929]">
                                      <p className="font-semibold">
                                        {b.eventDate}
                                        {b.endDate ? ` to ${b.endDate}` : ""}
                                      </p>
                                      <p className="text-[#292929]/70">
                                        {b.startTime} ({b.durationLabel})
                                      </p>
                                    </td>
                                    <td className="min-w-[10rem] max-w-[14rem] break-words px-3 py-3 text-[#292929]">{b.venue}</td>
                                    <td className="min-w-[10rem] px-3 py-3 text-[#292929]">
                                      <p>{b.services.map((s) => s.serviceNameSnapshot).join(", ") || "—"}</p>
                                      <p className="mt-0.5 text-[#292929]/70">Staff needed: {b.staffCount}</p>
                                    </td>
                                    <td className="min-w-[11rem] px-3 py-3 text-[#292929]">
                                      {b.staffSelections.length === 0 && b.packageSelections.length === 0 ? (
                                        "—"
                                      ) : (
                                        <div className="space-y-1">
                                          {b.staffSelections.length > 0 && (
                                            <p>
                                              <span className="font-semibold text-[#111111]">Staff:</span>{" "}
                                              {b.staffSelections
                                                .map(
                                                  (s) =>
                                                    `${s.staffNameSnapshot}${
                                                      s.consultancyPriceSnapshot ? ` (${inr(s.consultancyPriceSnapshot)})` : ""
                                                    }`,
                                                )
                                                .join(", ")}
                                            </p>
                                          )}
                                          {b.packageSelections.length > 0 && (
                                            <p>
                                              <span className="font-semibold text-[#111111]">Packages:</span>{" "}
                                              {b.packageSelections
                                                .map((p) => `${p.packageNameSnapshot} × ${p.quantity} (${inr(p.unitPriceInrSnapshot)})`)
                                                .join(", ")}
                                            </p>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                    <td className="min-w-[8rem] px-3 py-3">
                                      {b.quotedAmountInr !== null ? (
                                        <>
                                          <span className="inline-block rounded-lg border border-[#B8860B] bg-[#E6B325]/15 px-2 py-1 font-bold text-[#111111]">
                                            {inr(b.quotedAmountInr)}
                                          </span>
                                          {b.quotationNotes && <p className="mt-1 text-[#292929]/70">{b.quotationNotes}</p>}
                                        </>
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                    <td className="min-w-[9rem] px-3 py-3 text-[#292929]">
                                      {activeAssigned.length > 0 ? activeAssigned.map((a) => `${a.staffName} (${a.staffCode})`).join(", ") : "—"}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3">
                                      <StatusPill status={b.status} />
                                    </td>
                                    <td className="px-3 py-3">
                                      {hasHistory ? (
                                        <button
                                          type="button"
                                          aria-expanded={open}
                                          aria-label={`${open ? "Hide" : "Show"} status history for ${b.referenceNumber}`}
                                          onClick={() =>
                                            setExpandedBookings((prev) => {
                                              const next = new Set(prev);
                                              if (next.has(b.id)) next.delete(b.id);
                                              else next.add(b.id);
                                              return next;
                                            })
                                          }
                                          className={cn(
                                            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95",
                                            FOCUS,
                                            open
                                              ? "border-[#111111] bg-[#111111] text-[#E6B325]"
                                              : "border-[#D6D6D6] bg-white text-[#292929] hover:border-[#B8860B] hover:text-[#B8860B]",
                                          )}
                                        >
                                          <Icon n="history" size={13} />
                                          {b.statusHistory.length}
                                          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
                                        </button>
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                  </tr>
                                  {open && hasHistory && (
                                    <tr className="border-b border-[#D6D6D6]/70 bg-[#FAF9F6]">
                                      <td colSpan={9} className="px-4 py-3">
                                        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#292929]/70">
                                          <Icon n="history" size={12} />
                                          Status history · {b.referenceNumber}
                                        </p>
                                        <ol className="relative space-y-2 border-l-2 border-[#E6B325]/60 pl-4">
                                          {b.statusHistory.map((h) => (
                                            <li key={h.id} className="relative text-[11px] text-[#292929]">
                                              <span aria-hidden="true" className="absolute -left-[1.4rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#FAF9F6] bg-[#B8860B]" />
                                              {h.fromStatus ? `${BOOKING_STATUS_LABELS[h.fromStatus]} → ` : ""}
                                              <strong>{BOOKING_STATUS_LABELS[h.toStatus]}</strong> ({formatIstDateTime(new Date(h.createdAt))})
                                              {h.note ? ` · ${h.note}` : ""}
                                            </li>
                                          ))}
                                        </ol>
                                      </td>
                                    </tr>
                                  )}
                                </Fragment>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* ── Enquiries table ── */}
                  <section aria-labelledby="customer-enquiries-title" className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm">
                    <div className="flex items-center justify-between gap-2 bg-[#292929] px-4 py-3 text-[#FAF9F6]">
                      <h3 id="customer-enquiries-title" className="flex items-center gap-2 !text-lg text-[#FAF9F6]">
                        <Icon n="chat" size={16} className="text-[#E6B325]" />
                        Enquiries
                      </h3>
                      <span className="rounded-full bg-[#E6B325] px-2.5 py-0.5 text-xs font-bold text-[#111111]">{detail.totalEnquiries}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left text-xs">
                        <thead>
                          <tr className="bg-[#111111]">
                            {["Reference", "Submitted", "Status", "Message"].map((h, i) => (
                              <th
                                key={h}
                                scope="col"
                                className={cn(
                                  "whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#E6B325]",
                                  i === 0 && "sticky left-0 z-10 bg-[#111111]",
                                )}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {detail.enquiries.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#292929]/70">
                                No enquiries for this customer.
                              </td>
                            </tr>
                          ) : (
                            detail.enquiries.map((e) => (
                              <tr key={e.id} className="border-b border-[#D6D6D6]/70 bg-white align-top transition last:border-0 even:bg-[#FAF9F6] hover:bg-[#E6B325]/10">
                                <td className="sticky left-0 z-[1] whitespace-nowrap bg-inherit px-3 py-3 font-mono text-xs font-bold text-[#111111]">
                                  {e.referenceNumber}
                                </td>
                                <td className="whitespace-nowrap px-3 py-3 text-[#292929]">{formatIstDateTime(new Date(e.submittedAt))}</td>
                                <td className="whitespace-nowrap px-3 py-3">
                                  <EnquiryPill status={e.status} />
                                </td>
                                <td className="min-w-[14rem] whitespace-pre-wrap break-words px-3 py-3 text-[#111111]">{e.message ?? "—"}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
