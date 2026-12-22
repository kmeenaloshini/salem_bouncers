"use client";

import { useState, type ReactNode } from "react";
import { BOOKING_STATUS_LABELS } from "@/lib/booking-constants";
import { ENQUIRY_STATUSES, ENQUIRY_STATUS_LABELS } from "@/lib/enquiry-constants";
import { cn } from "@/utils/cn";
import {
  REPORT_PAYMENT_METHOD_LABELS,
  REPORT_PAYMENT_STATUS_LABELS,
  type ReportGrowth,
  type ReportsAnalyticsResult,
} from "@/types/reports-api";
import { BarChart, DonutChart, HBarList, LineChart, ProgressBars, SplitBar, Sparkline } from "./ReportCharts";
import { RIcon, type ReportIconName } from "./report-icons";
import RecentBookingsPanel from "./RecentBookingsPanel";
import type { ReportFilterState } from "./ReportsFilterBar";
import { REPORT_CARD, REPORT_COLORS, REPORT_PALETTE, bucketLabel, money, monthLabel, pct, titleCase } from "./report-utils";

/* Palette: Gold #E6B325 / #B8860B · Dark #111111 / #292929 · Light #D6D6D6 / #FAF9F6 */

const num = (n: number) => n.toLocaleString("en-IN");
const ratio = (part: number, whole: number): number | null => (whole > 0 ? Math.round((part / whole) * 100) : null);

/** Booking status colours for the donut: brand palette first, red only for cancelled. */
const STATUS_COLORS: Record<string, string> = {
  COMPLETED: "#111111",
  CONFIRMED: "#E6B325",
  STAFF_ASSIGNED: "#B8860B",
  QUOTATION_SHARED: "#F3D77A",
  UNDER_REVIEW: "#8C8C8C",
  PENDING: "#D6D6D6",
  CANCELLED: "#B91C1C",
};

const SECTION_LINKS: [string, string][] = [
  ["rpt-bookings", "Bookings"],
  ["rpt-enquiries", "Enquiries"],
  ["rpt-staff", "Staff"],
  ["rpt-revenue", "Revenue"],
  ["rpt-commission", "Commission"],
  ["rpt-staff-payments", "Staff payments"],
  ["rpt-profit", "Profit & loss"],
  ["rpt-growth", "Growth"],
  ["rpt-monthly", "Monthly"],
  ["rpt-records", "Records"],
];

/** Chart wrapper: on narrow phones the chart keeps a readable width and scrolls sideways inside its card. */
function ChartScroll({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <div className="min-w-[460px]">{children}</div>
    </div>
  );
}

function Section({ id, icon, title, caption, children }: { id: string; icon: ReportIconName; title: string; caption?: string; children: ReactNode }) {
  return (
    <section id={id} className="mb-10 scroll-mt-20">
      <div className="mb-3 flex items-start gap-3.5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#E6B325] shadow-md shadow-[#111111]/20 ring-1 ring-[#E6B325]/40">
          <RIcon n={icon} />
        </span>
        <div className="min-w-0">
          <h2 className="text-2xl text-[#111111]">{title}</h2>
          {caption && <p className="mt-0.5 max-w-3xl text-sm leading-relaxed text-[#292929]/80">{caption}</p>}
        </div>
      </div>
      <div aria-hidden="true" className="mb-4 h-px bg-gradient-to-r from-[#B8860B] via-[#D6D6D6] to-transparent" />
      {children}
    </section>
  );
}

/** Growth badge: green for an increase, red for a decrease; the gold tone sits on the gold revenue card. */
function Change({ g, tone = "light" }: { g: ReportGrowth; tone?: "light" | "gold" }) {
  if (g.changePct === null) {
    return (
      <span className={cn("text-[11px] font-medium", tone === "gold" ? "text-[#111111]/70" : "text-[#292929]/60")} title="Nothing recorded in the previous period to compare with">
        no prior data
      </span>
    );
  }
  const up = g.changePct >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums",
        tone === "gold"
          ? "bg-[#111111] text-[#FAF9F6]"
          : up
            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
            : "bg-red-50 text-red-700 ring-1 ring-red-200",
      )}
      title="Compared with the previous period of the same length"
    >
      <svg width="9" height="9" viewBox="0 0 8 8" aria-hidden="true" className={cn(up ? "" : "rotate-180", tone === "gold" && (up ? "text-emerald-300" : "text-red-300"))}>
        <path d="M4 1l3 5H1z" fill="currentColor" />
      </svg>
      {Math.abs(g.changePct)}%<span className="sr-only">{up ? "increase" : "decrease"}</span>
    </span>
  );
}

function GrowthText({ g, goodWhenUp = true }: { g: ReportGrowth; goodWhenUp?: boolean }) {
  if (g.changePct === null) return <span className="text-xs text-[#292929]/60">no prior data</span>;
  const up = g.changePct >= 0;
  const flat = g.changePct === 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums",
        flat ? "bg-[#D6D6D6]/60 text-[#292929]" : up === goodWhenUp ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200",
      )}
    >
      {up ? "▲" : "▼"} {Math.abs(g.changePct)}%
    </span>
  );
}

interface Kpi {
  label: string;
  value: string;
  note: string;
  icon: ReportIconName;
  change: ReactNode;
  spark: number[];
  variant?: "gold";
  negative?: boolean;
}

function KpiCard({ k }: { k: Kpi }) {
  const gold = k.variant === "gold";
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl p-5 transition duration-200 hover:-translate-y-0.5",
        gold
          ? "bg-gradient-to-br from-[#E6B325] via-[#E6B325] to-[#B8860B] text-[#111111] shadow-[0_18px_38px_-16px_rgba(184,134,11,0.85)]"
          : cn(REPORT_CARD, "hover:border-[#B8860B]/60 hover:shadow-lg"),
      )}
    >
      {gold ? (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full border border-[#111111]/15" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-2 h-14 w-14 rounded-full bg-[#FAF9F6]/20 blur-sm" />
        </>
      ) : (
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8860B] to-[#E6B325] opacity-0 transition group-hover:opacity-100" />
      )}
      <div className="relative flex items-start justify-between gap-2">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#111111] text-[#E6B325] shadow-md shadow-[#111111]/20">
          <RIcon n={k.icon} />
        </span>
        {k.change}
      </div>
      <p className={cn("relative mt-4 text-sm font-semibold", gold ? "text-[#111111]/80" : "text-[#292929]")}>{k.label}</p>
      <p className={cn("relative mt-1 break-words font-display text-3xl tabular-nums tracking-wide", k.negative && !gold && "text-red-700")}>{k.value}</p>
      <p className={cn("relative mt-1 min-h-[2.25rem] text-xs leading-snug", gold ? "text-[#111111]/75" : "text-[#292929]/70")}>{k.note}</p>
      <div className="relative mt-2">
        <Sparkline values={k.spark} color={gold ? "#111111" : "#B8860B"} />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone = "default",
  dot,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "bad" | "gold";
  dot?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B8860B]/50 hover:shadow-md">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#292929]/70">
        {dot && <i className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />}
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 break-words font-display text-2xl tabular-nums tracking-wide",
          tone === "bad" ? "text-red-700" : tone === "gold" ? "text-[#B8860B]" : "text-[#111111]",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] leading-snug text-[#292929]/70">{hint}</p>}
    </div>
  );
}

function Panel({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn(REPORT_CARD, "p-5 md:p-6", className)}>
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="mt-1 h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-[#E6B325] to-[#B8860B]" />
        <div className="min-w-0">
          <h3 className="text-base font-bold normal-case tracking-normal text-[#111111] [font-family:inherit]">{title}</h3>
          {subtitle && <p className="text-sm text-[#292929]/75">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SimpleTable({
  columns,
  rows,
  empty,
  maxHeight,
}: {
  columns: { label: string; align?: "right" }[];
  rows: ReactNode[][];
  empty: string;
  maxHeight?: string;
}) {
  if (rows.length === 0) return <p className="rounded-xl border border-dashed border-[#D6D6D6] bg-[#FAF9F6] py-8 text-center text-sm text-[#292929]">{empty}</p>;
  return (
    <div className={cn("overflow-auto rounded-xl border border-[#D6D6D6]", maxHeight)}>
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.label}
                scope="col"
                className={cn(
                  "sticky top-0 whitespace-nowrap border-b-2 border-[#E6B325] bg-[#111111] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[#D6D6D6]",
                  c.align === "right" && "text-right",
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={cn("border-b border-[#D6D6D6]/70 transition-colors last:border-b-0 hover:bg-[#E6B325]/10", i % 2 === 1 ? "bg-[#FAF9F6]" : "bg-white")}>
              {row.map((cell, j) => (
                <td key={j} className={cn("whitespace-nowrap px-4 py-3 tabular-nums text-[#292929]", columns[j]?.align === "right" && "text-right")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActivePill({ active }: { active: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", active ? "bg-[#111111] text-[#E6B325]" : "bg-[#D6D6D6] text-[#292929]")}>
      <i className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-[#E6B325]" : "bg-[#292929]/50")} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

/** Row in a profit-and-loss statement. */
function PlRow({ label, value, strong, minus }: { label: string; value: string; strong?: boolean; minus?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-2", strong ? "font-semibold text-[#111111]" : minus ? "text-[#292929]" : "text-[#111111]")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export default function ReportsAnalyticsView({
  data,
  filters,
  disabled,
}: {
  data: ReportsAnalyticsResult;
  filters: ReportFilterState;
  disabled: boolean;
}) {
  const [staffTab, setStaffTab] = useState<"performance" | "commission" | "payments">("performance");
  const g = data.filters.granularity;
  const staffFiltered = data.filters.staffId !== null;
  const labelOf = (b: string) => bucketLabel(b, g);
  const b = data.bookings;
  const e = data.enquiries;
  const r = data.revenue;
  const pl = data.profitLoss;
  const nonCancelled = b.total - b.cancelled;
  const periodName = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" }[g];

  const topStaff = data.staff.rows
    .filter((s) => s.completedBookings > 0 || s.assignedBookings > 0)
    .slice(0, 5)
    .map((s) => ({ label: s.name, value: s.completedBookings, note: `of ${s.assignedBookings} assigned` }));

  const kpis: Kpi[] = [
    {
      label: "Revenue",
      value: money(r.collectedInr),
      note: `Cash collected · ${money(r.outstandingInr)} still outstanding`,
      icon: "rupee",
      change: <Change g={data.comparison.revenue} tone="gold" />,
      spark: r.trend.map((t) => t.collectedInr),
      variant: "gold",
    },
    {
      label: "Bookings",
      value: num(b.total),
      note: `${num(b.completed)} completed · ${num(b.cancelled)} cancelled`,
      icon: "calendar",
      change: <Change g={data.comparison.bookings} />,
      spark: b.trend.map((t) => t.total),
    },
    {
      label: "Enquiries",
      value: num(e.total),
      note: `${num(e.resolved)} resolved · ${pct(e.resolutionRatePct)} resolution rate`,
      icon: "inbox",
      change: <Change g={data.comparison.enquiries} />,
      spark: e.trend.map((t) => t.total),
    },
    {
      label: "Commission",
      value: money(data.commission.generatedInr),
      note: `${money(data.commission.paidToDateInr)} paid · ${money(data.commission.pendingInr)} pending`,
      icon: "percent",
      change: null,
      spark: data.commission.monthly.map((m) => m.generatedInr),
    },
    {
      label: "Staff payments",
      value: money(data.staffPayments.paidInPeriodInr),
      note: `Paid in period · ${money(data.staffPayments.pendingInr)} pending`,
      icon: "wallet",
      change: null,
      spark: data.staffPayments.monthly.map((m) => m.paidInr),
    },
    {
      label: "Net cash result",
      value: money(pl.cash.netInr),
      note: `After staff payments and commission${pl.cash.marginPct !== null ? ` · ${pct(pl.cash.marginPct)} margin` : ""}`,
      icon: "scale",
      change: <Change g={data.comparison.netCash} />,
      spark: pl.trend.map((t) => t.netInr),
      negative: pl.cash.netInr < 0,
    },
  ];

  return (
    <>
      {staffFiltered && (
        <p className="mb-5 flex items-start gap-3 rounded-2xl border border-[#B8860B] bg-[#E6B325]/15 px-4 py-3 text-sm leading-relaxed text-[#111111]">
          <span aria-hidden="true" className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#111111] text-xs font-bold text-[#E6B325]">
            i
          </span>
          <span>
            Staff filter is on: bookings and revenue cover bookings this staff member is assigned to (a booking shared by several staff is counted in full
            for each), and payments and commission cover this staff member only. Enquiries are not staff-specific and are unaffected.
          </span>
        </p>
      )}

      {/* ---------------- Hero KPIs ---------------- */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6" aria-label="Key figures">
        {kpis.map((k) => (
          <KpiCard key={k.label} k={k} />
        ))}
      </section>

      {/* ---------------- Section jump links ---------------- */}
      <nav
        aria-label="Report sections"
        className="sticky top-2 z-20 mb-8 flex gap-2 overflow-x-auto rounded-2xl border border-[#D6D6D6] bg-[#FAF9F6]/95 p-2 shadow-sm backdrop-blur"
      >
        {SECTION_LINKS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-semibold text-[#292929] transition hover:bg-[#111111] hover:text-[#E6B325] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* ---------------- Chart + progress ---------------- */}
      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Revenue vs payouts"
          subtitle={`${periodName} trend. Collected ${money(r.collectedInr)}, paid out ${money(pl.cash.expensesInr)}.`}
        >
          <ChartScroll>
            <BarChart
              ariaLabel="Revenue collected versus staff payments and commission paid over time"
              labels={pl.trend.map((t) => labelOf(t.bucket))}
              series={[
                { name: "Revenue", color: REPORT_COLORS.gold },
                { name: "Staff payments + commission", color: REPORT_COLORS.charcoal },
              ]}
              values={[pl.trend.map((t) => t.revenueInr), pl.trend.map((t) => t.expensesInr)]}
              format={money}
              emptyText="No payments recorded in this period."
            />
          </ChartScroll>
        </Panel>

        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#292929] to-[#111111] p-5 text-[#FAF9F6] shadow-[0_18px_40px_-18px_rgba(17,17,17,0.7)] ring-1 ring-[#E6B325]/25 md:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#E6B325]/15 blur-2xl" />
          <h2 className="relative text-xl text-[#E6B325]">Progress at a glance</h2>
          <p className="relative mb-5 text-sm text-[#D6D6D6]">Calculated from this period&apos;s records</p>
          <div className="relative">
            <ProgressBars
              items={[
                {
                  label: "Booking value collected",
                  value: ratio(r.receivedToDateInr, r.bookingValueInr),
                  note: r.bookingValueInr > 0 ? `${money(r.receivedToDateInr)} of ${money(r.bookingValueInr)}` : "No billed bookings",
                },
                {
                  label: "Bookings completed",
                  value: ratio(b.completed, nonCancelled),
                  note: `${num(b.completed)} of ${num(nonCancelled)} active bookings`,
                },
                {
                  label: "Enquiries resolved",
                  value: e.resolutionRatePct === null ? null : Math.round(e.resolutionRatePct),
                  note: `${num(e.resolved)} of ${num(e.qualified)} enquiries`,
                },
                {
                  label: "Commission paid",
                  value: ratio(data.commission.paidToDateInr, data.commission.generatedInr),
                  note: `${money(data.commission.paidToDateInr)} of ${money(data.commission.generatedInr)}`,
                },
                {
                  label: "Staff payments settled",
                  value: ratio(data.staffPayments.paidToDateInr, data.staffPayments.obligationsInr),
                  note: `${money(data.staffPayments.paidToDateInr)} of ${money(data.staffPayments.obligationsInr)}`,
                },
              ]}
            />
          </div>
        </section>
      </div>

      {/* ---------------- Service mix + recent bookings ---------------- */}
      <div className="mb-10 grid gap-6 lg:grid-cols-3">
        <Panel title="Bookings by service" subtitle={`Share of ${num(nonCancelled)} active bookings`}>
          <HBarList
            ranked
            items={data.services.topServices.map((s) => ({ label: s.name, value: s.bookings, note: `${ratio(s.bookings, nonCancelled) ?? 0}%` }))}
            format={num}
            emptyText="No bookings in this period."
          />
          {data.services.topPackages.length > 0 && (
            <div className="mt-6 border-t border-[#D6D6D6] pt-4">
              <h4 className="mb-3 text-sm font-bold text-[#111111]">Packages</h4>
              <HBarList
                ranked
                items={data.services.topPackages.map((p) => ({ label: p.name, value: p.bookings, note: `${num(p.units)} units` }))}
                color={REPORT_COLORS.darkGold}
                format={(n) => `${num(n)} bookings`}
              />
            </div>
          )}
        </Panel>

        <RecentBookingsPanel filters={filters} disabled={disabled} />
      </div>

      {/* ---------------- bookings ---------------- */}
      <Section
        id="rpt-bookings"
        icon="calendar"
        title="Bookings"
        caption={`${data.filters.dateBasis === "event" ? "By event date" : "By date booked"} · ${data.filters.from} to ${data.filters.to} (IST)`}
      >
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Total bookings" value={num(b.total)} tone="gold" />
          <Stat label="Confirmed" value={num(b.confirmed)} hint="Confirmed + staff assigned" dot={REPORT_COLORS.gold} />
          <Stat label="Pending" value={num(b.pending)} hint="New, under review, quoted" dot={REPORT_COLORS.darkGold} />
          <Stat label="Completed" value={num(b.completed)} dot={REPORT_COLORS.ink} />
          <Stat label="Cancelled" value={num(b.cancelled)} tone={b.cancelled > 0 ? "bad" : "default"} dot={REPORT_COLORS.red} />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Booking trend" subtitle="Bookings in each period, split by status" className="lg:col-span-2">
            <ChartScroll>
              <BarChart
                ariaLabel="Bookings over time by status"
                labels={b.trend.map((t) => labelOf(t.bucket))}
                series={[
                  { name: "Completed", color: REPORT_COLORS.ink },
                  { name: "Confirmed", color: REPORT_COLORS.gold },
                  { name: "Pending", color: REPORT_COLORS.darkGold },
                  { name: "Cancelled", color: REPORT_COLORS.red },
                ]}
                values={[b.trend.map((t) => t.completed), b.trend.map((t) => t.confirmed), b.trend.map((t) => t.pending), b.trend.map((t) => t.cancelled)]}
                stacked
                format={num}
                emptyText="No bookings in this period."
              />
            </ChartScroll>
          </Panel>
          <Panel title="By status" subtitle="Share of all bookings in the period">
            <DonutChart
              ariaLabel="Bookings by status"
              items={Object.entries(b.byStatus).map(([k, v]) => ({
                label: BOOKING_STATUS_LABELS[k as keyof typeof BOOKING_STATUS_LABELS] ?? titleCase(k),
                value: v,
                color: STATUS_COLORS[k] ?? REPORT_COLORS.slate,
              }))}
              format={num}
              centerValue={num(b.total)}
              centerLabel="bookings"
              emptyText="No bookings in this period."
            />
            <p className="mt-4 border-t border-[#D6D6D6] pt-3 text-xs text-[#292929]">
              Consultancy <b className="text-[#111111]">{num(b.byModel.CONSULTANCY)}</b> · Package <b className="text-[#111111]">{num(b.byModel.PACKAGE)}</b>
            </p>
          </Panel>
        </div>
      </Section>

      {/* ---------------- enquiries ---------------- */}
      <Section
        id="rpt-enquiries"
        icon="inbox"
        title="Enquiries"
        caption="By date received, using the same statuses as the Enquiries screen. The resolution rate is Resolved ÷ enquiries that are not spam."
      >
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <Stat label="Total enquiries" value={num(e.total)} tone="gold" />
          {ENQUIRY_STATUSES.map((s) => (
            <Stat key={s} label={ENQUIRY_STATUS_LABELS[s]} value={num(e.byStatus[s])} />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Enquiries received vs resolved" subtitle="How many received enquiries are now Resolved" className="lg:col-span-2">
            <ChartScroll>
              <BarChart
                ariaLabel="Enquiries received and resolved over time"
                labels={e.trend.map((t) => labelOf(t.bucket))}
                series={[
                  { name: "Received", color: REPORT_COLORS.gold },
                  { name: ENQUIRY_STATUS_LABELS.RESOLVED, color: REPORT_COLORS.charcoal },
                ]}
                values={[e.trend.map((t) => t.total), e.trend.map((t) => t.resolved)]}
                format={num}
                emptyText="No enquiries in this period."
              />
            </ChartScroll>
          </Panel>
          <Panel title="Status breakdown" subtitle="Enquiries by current status">
            <HBarList
              items={ENQUIRY_STATUSES.map((s) => ({ label: ENQUIRY_STATUS_LABELS[s], value: e.byStatus[s] }))}
              color={REPORT_COLORS.darkGold}
              format={num}
              emptyText="No enquiries in this period."
            />
            <p className="mt-4 flex items-center justify-between gap-2 border-t border-[#D6D6D6] pt-3 text-xs text-[#292929]">
              <span>{num(e.resolved)} resolved</span>
              <span className="rounded-full bg-[#111111] px-2.5 py-1 font-bold text-[#E6B325]">Resolution rate {pct(e.resolutionRatePct)}</span>
            </p>
          </Panel>
        </div>
      </Section>

      {/* ---------------- staff ---------------- */}
      <Section id="rpt-staff" icon="users" title="Staff" caption="Totals are current. Assignments, payments and commission use the selected period and filters.">
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total staff" value={num(data.staff.total)} tone="gold" />
          <Stat label="Active" value={num(data.staff.active)} dot={REPORT_COLORS.gold} />
          <Stat label="Inactive" value={num(data.staff.inactive)} dot={REPORT_COLORS.slate} />
          <Stat label="Newly joined" value={num(data.staff.newlyJoined)} hint="Profiles created in this period" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Top performing staff" subtitle="Most completed bookings">
            <HBarList ranked items={topStaff} color={REPORT_COLORS.charcoal} format={(n) => `${num(n)} completed`} emptyText="No staff assignments in this period." />
          </Panel>
          <Panel title="Staff-wise summary" className="lg:col-span-2">
            <div role="tablist" aria-label="Staff summary view" className="mb-4 inline-flex rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] p-1 text-sm">
              {(
                [
                  ["performance", "Performance"],
                  ["commission", "Commission"],
                  ["payments", "Payments"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={staffTab === key}
                  onClick={() => setStaffTab(key)}
                  className={cn(
                    "rounded-lg px-3.5 py-1.5 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8860B]",
                    staffTab === key ? "bg-[#111111] text-[#E6B325] shadow" : "text-[#292929] hover:bg-[#D6D6D6]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {staffTab === "performance" && (
              <SimpleTable
                maxHeight="max-h-80"
                empty="No staff found."
                columns={[{ label: "Staff" }, { label: "Status" }, { label: "Assigned", align: "right" }, { label: "Completed", align: "right" }, { label: "Replaced", align: "right" }]}
                rows={data.staff.rows.map((s) => [
                  <span key="n" className="font-medium text-[#111111]">
                    {s.name} <span className="font-normal text-[#292929]/60">{s.code}</span>
                  </span>,
                  <ActivePill key="a" active={s.isActive} />,
                  num(s.assignedBookings),
                  num(s.completedBookings),
                  num(s.replacedAssignments),
                ])}
              />
            )}
            {staffTab === "commission" && (
              <SimpleTable
                maxHeight="max-h-80"
                empty="No staff found."
                columns={[{ label: "Staff" }, { label: "Generated", align: "right" }, { label: "Paid to date", align: "right" }, { label: "Pending", align: "right" }, { label: "Paid in period", align: "right" }]}
                rows={data.staff.rows.map((s) => [
                  <span key="n" className="font-medium text-[#111111]">
                    {s.name}
                  </span>,
                  money(s.commissionGeneratedInr),
                  money(s.commissionPaidToDateInr),
                  money(s.commissionPendingInr),
                  money(s.commissionPaidInPeriodInr),
                ])}
              />
            )}
            {staffTab === "payments" && (
              <SimpleTable
                maxHeight="max-h-80"
                empty="No staff found."
                columns={[{ label: "Staff" }, { label: "Obligations", align: "right" }, { label: "Paid in period", align: "right" }, { label: "Pending", align: "right" }]}
                rows={data.staff.rows.map((s) => [
                  <span key="n" className="font-medium text-[#111111]">
                    {s.name}
                  </span>,
                  money(s.paymentObligationsInr),
                  money(s.paymentsPaidInPeriodInr),
                  money(s.paymentsPendingInr),
                ])}
              />
            )}
            {data.staff.rowsTruncated && <p className="mt-2 text-xs text-[#292929]">Showing the top 200 staff members. Use the staff filter to see others.</p>}
          </Panel>
        </div>
      </Section>

      {/* ---------------- revenue ---------------- */}
      <Section
        id="rpt-revenue"
        icon="rupee"
        title="Revenue"
        caption="Collected revenue is cash actually received (reversed receipts and receipts on cancelled bookings are excluded). Booking value is the established receivable, not cash."
      >
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Collected in period" value={money(r.collectedInr)} tone="gold" hint={`${num(r.collectedCount)} receipts, by payment date`} />
          <Stat label="Booking value" value={money(r.bookingValueInr)} hint={`Quoted ${money(r.quotedInr)}`} />
          <Stat label="Received to date" value={money(r.receivedToDateInr)} hint="On these bookings" />
          <Stat label="Outstanding" value={money(r.outstandingInr)} tone={r.outstandingInr > 0 ? "bad" : "default"} hint="Booking value − received" />
        </div>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Stat label="Today" value={money(r.todayInr)} />
          <Stat label="This week" value={money(r.thisWeekInr)} />
          <Stat label="This month" value={money(r.thisMonthInr)} />
          <Stat label="This year" value={money(r.thisYearInr)} />
          <Stat label="Reversed receipts" value={money(r.reversedInr)} hint={`${num(r.reversedCount)} in period`} />
          <Stat label="Held on cancelled" value={money(r.heldOnCancelledInr)} tone={r.heldOnCancelledInr > 0 ? "bad" : "default"} hint="Not counted as revenue" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Revenue trend" subtitle="Cash collected in each period" className="lg:col-span-2">
            <ChartScroll>
              <LineChart
                ariaLabel="Collected revenue over time"
                labels={r.trend.map((t) => labelOf(t.bucket))}
                series={[{ name: "Collected", color: REPORT_COLORS.darkGold }]}
                values={[r.trend.map((t) => t.collectedInr)]}
                format={money}
                emptyText="No payments received in this period."
              />
            </ChartScroll>
          </Panel>
          <Panel title="Payment methods" subtitle="How customers paid">
            <DonutChart
              ariaLabel="Collected revenue by payment method"
              items={r.methodBreakdown.map((m, i) => ({
                label: REPORT_PAYMENT_METHOD_LABELS[m.method] ?? titleCase(m.method),
                value: m.amountInr,
                color: REPORT_PALETTE[i % REPORT_PALETTE.length],
                note: `· ${num(m.count)}`,
              }))}
              format={money}
              centerValue={money(r.methodBreakdown.reduce((a, m) => a + m.amountInr, 0))}
              centerLabel="collected"
              emptyText="No payments received in this period."
            />
          </Panel>
        </div>
        <Panel title="Payment status of bookings" subtitle="Billed, received and outstanding per payment status" className="mt-4">
          <SimpleTable
            empty="No bookings in this period."
            columns={[{ label: "Status" }, { label: "Bookings", align: "right" }, { label: "Booking value", align: "right" }, { label: "Received", align: "right" }, { label: "Outstanding", align: "right" }]}
            rows={r.paymentStatusBreakdown.map((p) => [
              <span key="s" className="font-medium text-[#111111]">
                {REPORT_PAYMENT_STATUS_LABELS[p.status]}
              </span>,
              num(p.bookings),
              money(p.billedInr),
              money(p.receivedInr),
              <span key="o" className={cn(p.outstandingInr > 0 && "font-semibold text-red-700")}>
                {money(p.outstandingInr)}
              </span>,
            ])}
          />
          <p className="mt-2 text-xs text-[#292929]">Cancelled bookings are excluded from this table.</p>
        </Panel>
      </Section>

      {/* ---------------- commission ---------------- */}
      <Section id="rpt-commission" icon="percent" title="Commission" caption="Commission due to staff, from commission records created in the period (rate frozen when each record was created).">
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Generated" value={money(data.commission.generatedInr)} tone="gold" hint={`${num(data.commission.generatedCount)} records`} />
          <Stat label="Paid to date" value={money(data.commission.paidToDateInr)} hint="On these records" />
          <Stat label="Pending" value={money(data.commission.pendingInr)} tone={data.commission.pendingInr > 0 ? "bad" : "default"} />
          <Stat label="Paid in period" value={money(data.commission.paidInPeriodInr)} hint="Cash paid out, by payment date" />
        </div>
        <Panel title="Monthly commission summary" subtitle="Generated versus paid, month by month">
          <SimpleTable
            empty="No commission activity in this period."
            columns={[{ label: "Month" }, { label: "Generated", align: "right" }, { label: "Paid", align: "right" }]}
            rows={data.commission.monthly
              .filter((m) => m.generatedInr > 0 || m.paidInr > 0)
              .map((m) => [monthLabel(m.bucket), money(m.generatedInr), money(m.paidInr)])}
          />
          {data.commission.reversedRecordsInr > 0 && (
            <p className="mt-2 text-xs text-[#292929]">{money(data.commission.reversedRecordsInr)} of reversed commission records is excluded.</p>
          )}
        </Panel>
      </Section>

      {/* ---------------- staff payments ---------------- */}
      <Section id="rpt-staff-payments" icon="wallet" title="Staff payments" caption="Salary and other amounts owed to staff, from payment obligations created in the period.">
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total obligations" value={money(data.staffPayments.obligationsInr)} tone="gold" hint={`${num(data.staffPayments.obligationsCount)} obligations`} />
          <Stat label="Paid to date" value={money(data.staffPayments.paidToDateInr)} hint="On these obligations" />
          <Stat label="Pending" value={money(data.staffPayments.pendingInr)} tone={data.staffPayments.pendingInr > 0 ? "bad" : "default"} />
          <Stat label="Overdue" value={money(data.staffPayments.overdueInr)} tone={data.staffPayments.overdueInr > 0 ? "bad" : "default"} hint={`${num(data.staffPayments.overdueCount)} past due date`} />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Stat label="Paid in period" value={money(data.staffPayments.paidInPeriodInr)} hint={`${num(data.staffPayments.paidInPeriodCount)} payments, by payment date`} />
            <Stat label="Reversed in period" value={money(data.staffPayments.reversedInPeriodInr)} hint="Not counted as paid" />
          </div>
          <Panel title="Monthly staff payments" subtitle="Owed versus paid, month by month" className="lg:col-span-2">
            <SimpleTable
              empty="No staff payments in this period."
              columns={[{ label: "Month" }, { label: "Owed", align: "right" }, { label: "Paid", align: "right" }]}
              rows={data.staffPayments.monthly
                .filter((m) => m.obligationsInr > 0 || m.paidInr > 0)
                .map((m) => [monthLabel(m.bucket), money(m.obligationsInr), money(m.paidInr)])}
            />
          </Panel>
        </div>
      </Section>

      {/* ---------------- profit & loss ---------------- */}
      <Section
        id="rpt-profit"
        icon="scale"
        title="Revenue vs expenses"
        caption="Expenses are the staff payments and commission payouts recorded in the system. Other business overheads are not tracked, so treat profit as profit after staff costs."
      >
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Panel title="Cash basis" subtitle="Money in and out during the period">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2 rounded-xl bg-[#111111] p-4 text-[#FAF9F6]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D6D6D6]">Net cash result</p>
                <p className={cn("font-display text-3xl tabular-nums", pl.cash.netInr < 0 ? "text-red-400" : "text-[#E6B325]")}>{money(pl.cash.netInr)}</p>
              </div>
              {pl.cash.marginPct !== null && <span className="rounded-full bg-[#E6B325] px-3 py-1 text-xs font-bold text-[#111111]">{pct(pl.cash.marginPct)} margin</span>}
            </div>
            <dl className="divide-y divide-[#D6D6D6] text-sm">
              <PlRow label="Revenue collected" value={money(pl.cash.revenueInr)} strong />
              <PlRow label="− Staff payments" value={money(pl.cash.staffPaymentsInr)} minus />
              <PlRow label="− Commission paid" value={money(pl.cash.commissionPaidInr)} minus />
            </dl>
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#292929]/70">Where the revenue went</p>
              <SplitBar
                format={money}
                segments={[
                  { label: "Staff payments", value: pl.cash.staffPaymentsInr, color: REPORT_COLORS.charcoal },
                  { label: "Commission paid", value: pl.cash.commissionPaidInr, color: REPORT_COLORS.darkGold },
                  { label: "Retained", value: pl.cash.netInr, color: REPORT_COLORS.gold },
                ]}
              />
            </div>
          </Panel>
          <Panel title="Accrual basis" subtitle="Bookings and obligations of the period">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2 rounded-xl bg-[#111111] p-4 text-[#FAF9F6]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D6D6D6]">Expected result</p>
                <p className={cn("font-display text-3xl tabular-nums", pl.accrual.netInr < 0 ? "text-red-400" : "text-[#E6B325]")}>{money(pl.accrual.netInr)}</p>
              </div>
            </div>
            <dl className="divide-y divide-[#D6D6D6] text-sm">
              <PlRow label="Booking value" value={money(pl.accrual.bookingValueInr)} strong />
              <PlRow label="− Staff obligations" value={money(pl.accrual.staffObligationsInr)} minus />
              <PlRow label="− Commission generated" value={money(pl.accrual.commissionGeneratedInr)} minus />
            </dl>
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#292929]/70">Where the booking value goes</p>
              <SplitBar
                format={money}
                segments={[
                  { label: "Staff obligations", value: pl.accrual.staffObligationsInr, color: REPORT_COLORS.charcoal },
                  { label: "Commission generated", value: pl.accrual.commissionGeneratedInr, color: REPORT_COLORS.darkGold },
                  { label: "Expected result", value: pl.accrual.netInr, color: REPORT_COLORS.gold },
                ]}
              />
            </div>
          </Panel>
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Customers still owe" value={money(pl.outstanding.receivableInr)} hint="Outstanding receivables" tone={pl.outstanding.receivableInr > 0 ? "bad" : "default"} />
          <Stat label="Owed to staff" value={money(pl.outstanding.staffPayableInr)} hint="Pending staff payments" />
          <Stat label="Commission due" value={money(pl.outstanding.commissionPayableInr)} hint="Pending commission" />
        </div>
        <Panel title="Revenue, expenses and net result" subtitle="Trend for the selected period">
          <ChartScroll>
            <LineChart
              ariaLabel="Revenue, expenses and net result over time"
              labels={pl.trend.map((t) => labelOf(t.bucket))}
              series={[
                { name: "Revenue", color: REPORT_COLORS.gold },
                { name: "Expenses", color: REPORT_COLORS.charcoal },
                { name: "Net", color: REPORT_COLORS.darkGold },
              ]}
              values={[pl.trend.map((t) => t.revenueInr), pl.trend.map((t) => t.expensesInr), pl.trend.map((t) => t.netInr)]}
              format={money}
              emptyText="No payments recorded in this period."
            />
          </ChartScroll>
        </Panel>
      </Section>

      {/* ---------------- growth + monthly ---------------- */}
      <Section id="rpt-growth" icon="trend" title="Growth vs previous period" caption={`Compared with ${data.previousPeriod.from} to ${data.previousPeriod.to}, the same number of days immediately before.`}>
        <SimpleTable
          empty=""
          columns={[{ label: "Measure" }, { label: "This period", align: "right" }, { label: "Previous", align: "right" }, { label: "Change", align: "right" }]}
          rows={(
            [
              ["Bookings", data.comparison.bookings, num, true],
              ["Enquiries", data.comparison.enquiries, num, true],
              ["Booking value", data.comparison.bookingValue, money, true],
              ["Collected revenue", data.comparison.revenue, money, true],
              ["Expenses paid", data.comparison.expenses, money, false],
              ["Net cash result", data.comparison.netCash, money, true],
            ] as const
          ).map(([label, gr, fmt, good]) => [
            <span key="l" className="font-medium text-[#111111]">
              {label}
            </span>,
            fmt(gr.current),
            fmt(gr.previous),
            <GrowthText key={label} g={gr} goodWhenUp={good} />,
          ])}
        />
      </Section>

      <Section id="rpt-monthly" icon="chart" title="Monthly business performance" caption="Month-by-month totals. They add up to the period figures above.">
        <SimpleTable
          empty="No activity in this period."
          columns={[
            { label: "Month" },
            { label: "Bookings", align: "right" },
            { label: "Completed", align: "right" },
            { label: "Cancelled", align: "right" },
            { label: "Enquiries", align: "right" },
            { label: "Revenue", align: "right" },
            { label: "Staff pay", align: "right" },
            { label: "Commission", align: "right" },
            { label: "Net", align: "right" },
          ]}
          rows={data.monthly.rows.map((m) => [
            <span key="m" className="font-medium text-[#111111]">
              {monthLabel(m.bucket)}
            </span>,
            num(m.bookings),
            num(m.completed),
            num(m.cancelled),
            num(m.enquiries),
            money(m.revenueInr),
            money(m.staffPaymentsInr),
            money(m.commissionPaidInr),
            <span key="n" className={cn("font-bold", m.netInr < 0 ? "text-red-700" : "text-[#B8860B]")}>
              {money(m.netInr)}
            </span>,
          ])}
        />
        {data.monthly.truncated && <p className="mt-2 text-xs text-[#292929]">Showing the most recent 36 months of the range.</p>}
      </Section>
    </>
  );
}