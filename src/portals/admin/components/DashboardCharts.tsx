"use client";

import { motion } from "framer-motion";
import { useId, useState } from "react";
import type { DashboardTrendPoint } from "@/types/booking-api";

/**
 * Data-driven charts for the Admin Dashboard. They render only what they are given
 * (no built-in sample data) and show an explicit empty state when everything is zero.
 */

export interface StatusSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/* ───────────────────────── helpers ───────────────────────── */

/** Round the axis maximum up to a "nice" value and return evenly spaced ticks. */
function niceScale(maxValue: number): { max: number; ticks: number[] } {
  const safe = Math.max(maxValue, 4);
  const rough = safe / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const max = step * Math.ceil(safe / step);
  const ticks: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(Math.round(v));
  return { max, ticks };
}

function monthTitle(key: string): string {
  const d = new Date(`${key}-01T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[180px] place-items-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 text-center text-xs text-stone-400">
      {children}
    </div>
  );
}

/* ───────────────────────── monthly trend (bookings vs enquiries) ───────────────────────── */

const W = 640;
const H = 280;
const PAD = { l: 38, r: 12, t: 16, b: 34 };

export function TrendChart({ points }: { points: DashboardTrendPoint[] }) {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);

  const totalBookings = points.reduce((n, p) => n + p.bookings, 0);
  const totalEnquiries = points.reduce((n, p) => n + p.enquiries, 0);

  if (points.length === 0 || totalBookings + totalEnquiries === 0) {
    return <EmptyNote>No bookings or enquiries were received in this period yet. The trend appears here as soon as they arrive.</EmptyNote>;
  }

  const { max, ticks } = niceScale(Math.max(...points.map((p) => Math.max(p.bookings, p.enquiries))));
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const groupW = innerW / points.length;
  const barW = Math.min(24, groupW * 0.28);
  const y = (v: number) => PAD.t + innerH - (v / max) * innerH;

  const activeIndex = hover ?? points.length - 1;
  const active = points[activeIndex];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-stone-300">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#e6b325]" /> Bookings
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Enquiries
          </span>
        </div>
        <p className="rounded-lg border border-[#e6b325]/20 bg-[#e6b325]/[0.06] px-3 py-1.5 text-[11px] text-[#f3d77e]" aria-live="polite">
          <strong>{monthTitle(active.key)}</strong> · {active.bookings} booking{active.bookings === 1 ? "" : "s"} · {active.enquiries} enquir
          {active.enquiries === 1 ? "y" : "ies"}
        </p>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Monthly bookings and enquiries for the last ${points.length} months. ${totalBookings} bookings and ${totalEnquiries} enquiries in total.`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`${uid}-gold`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#fff0b5" />
            <stop offset="55%" stopColor="#e6b325" />
            <stop offset="100%" stopColor="#a87511" />
          </linearGradient>
          <linearGradient id={`${uid}-sky`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" strokeDasharray={t === 0 ? undefined : "3 5"} />
            <text x={PAD.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="#a8a29e">
              {t}
            </text>
          </g>
        ))}

        {points.map((p, i) => {
          const cx = PAD.l + groupW * i + groupW / 2;
          const isActive = i === activeIndex;
          const bars = [
            { v: p.bookings, x: cx - barW - 2, fill: `url(#${uid}-gold)` },
            { v: p.enquiries, x: cx + 2, fill: `url(#${uid}-sky)` },
          ];
          return (
            <g
              key={p.key}
              tabIndex={0}
              role="group"
              aria-label={`${monthTitle(p.key)}: ${p.bookings} bookings, ${p.enquiries} enquiries`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="outline-none"
            >
              <rect x={cx - groupW / 2} y={PAD.t} width={groupW} height={innerH} fill={isActive ? "rgba(230,179,37,0.07)" : "transparent"} rx="6" />
              {bars.map((b, bi) => {
                const h = Math.max(innerH - (y(b.v) - PAD.t), 0);
                return (
                  <g key={bi}>
                    <motion.rect
                      x={b.x}
                      width={barW}
                      rx="3"
                      fill={b.fill}
                      initial={{ y: PAD.t + innerH, height: 0 }}
                      animate={{ y: y(b.v), height: h }}
                      transition={{ duration: 0.6, delay: i * 0.05, ease: "easeOut" }}
                    />
                    {b.v > 0 && (
                      <text x={b.x + barW / 2} y={y(b.v) - 5} textAnchor="middle" fontSize="10" fontWeight="600" fill="#f5e7bd">
                        {b.v}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={cx} y={H - 12} textAnchor="middle" fontSize="11" fill={isActive ? "#f3d77e" : "#a8a29e"} fontWeight={isActive ? 700 : 500}>
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ───────────────────────── horizontal status bars ───────────────────────── */

export function StatusBars({ slices, total, emptyText }: { slices: StatusSlice[]; total: number; emptyText: string }) {
  if (total === 0) return <EmptyNote>{emptyText}</EmptyNote>;
  return (
    <ul className="space-y-3.5">
      {slices.map((s, i) => {
        const pct = total > 0 ? (s.value / total) * 100 : 0;
        return (
          <li key={s.key}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-stone-200">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
                {s.label}
              </span>
              <span className="tabular-nums text-stone-300">
                <strong className="text-white">{s.value}</strong> <span className="text-stone-500">· {Math.round(pct)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]" role="presentation">
              <motion.div
                className="h-full rounded-full"
                style={{ background: s.color }}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, delay: i * 0.05, ease: "easeOut" }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────────────────── donut ───────────────────────── */

/** Donut chart with the status details laid out directly underneath it. */
export function DonutChart({
  slices,
  total,
  centerLabel,
  emptyText,
}: {
  slices: StatusSlice[];
  total: number;
  centerLabel: string;
  emptyText: string;
}) {
  if (total === 0) return <EmptyNote>{emptyText}</EmptyNote>;

  const R = 56;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Chart */}
      <div className="relative h-48 w-48 shrink-0 sm:h-52 sm:w-52">
        <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-full bg-[#e6b325]/[0.05] blur-2xl" />
        <svg viewBox="0 0 140 140" className="relative h-full w-full -rotate-90" role="img" aria-label={`${centerLabel}: ${total} in total`}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="16" />
          {slices
            .filter((s) => s.value > 0)
            .map((s) => {
              const len = (s.value / total) * C;
              const circle = (
                <circle
                  key={s.key}
                  cx="70"
                  cy="70"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(len - 2, 0)} ${C - Math.max(len - 2, 0)}`}
                  strokeDashoffset={-offset}
                  style={{ transition: "stroke-dasharray 0.7s ease, stroke-dashoffset 0.7s ease" }}
                />
              );
              offset += len;
              return circle;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl font-bold text-white">{total}</span>
          <span className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-stone-400">{centerLabel}</span>
        </div>
      </div>

      {/* Status details, directly below the chart */}
      <ul className="grid w-full grid-cols-2 gap-2.5 min-[560px]:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
        {slices.map((s) => {
          const pct = Math.round((s.value / total) * 100);
          return (
            <li
              key={s.key}
              className={`flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 transition-colors hover:border-white/15 hover:bg-white/[0.06] ${
                s.value === 0 ? "opacity-55" : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2 text-xs text-stone-200">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color, boxShadow: s.value > 0 ? `0 0 8px ${s.color}88` : undefined }} />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums leading-tight">
                <strong className="block text-sm text-white">{s.value}</strong>
                <span className="block text-[10px] text-stone-500">{pct}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
