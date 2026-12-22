"use client";

import { useId, useState } from "react";
import { REPORT_COLORS } from "./report-utils";

/**
 * Dependency-free SVG charts for the Reports screen. Every chart scales to its container (viewBox),
 * shows a hover / tap tooltip, keeps a screen-reader summary and renders an explicit empty state when
 * every value is zero. All values come from the Reports API; nothing here is hard-coded.
 */

export interface ChartSeries {
  name: string;
  color: string;
}

interface AxisChartProps {
  labels: string[];
  series: ChartSeries[];
  /** values[seriesIndex][labelIndex] */
  values: number[][];
  format: (n: number) => string;
  height?: number;
  ariaLabel: string;
  emptyText?: string;
}

const W = 640;
const PAD = { l: 52, r: 12, t: 14, b: 30 };

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 10_000_000) return `${(n / 10_000_000).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (abs >= 100_000) return `${(n / 100_000).toFixed(1).replace(/\.0$/, "")}L`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

function useScale(values: number[][], stacked: boolean) {
  const flat = stacked
    ? values[0]?.map((_, i) => values.reduce((a, s) => a + (s[i] ?? 0), 0)) ?? []
    : values.flat();
  const max = niceMax(Math.max(0, ...flat));
  const min = Math.min(0, ...flat);
  return { max, min: min < 0 ? -niceMax(-min) : 0 };
}

/** Smooth S-curve through the points that never overshoots the data (so no false dips below zero). */
function smoothPath(pts: [number, number][]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
}

/** Bar with rounded top corners only (flat base), so stacked segments join cleanly. */
function topRoundedBar(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}L${x},${y + rr}Q${x},${y} ${x + rr},${y}L${x + w - rr},${y}Q${x + w},${y} ${x + w},${y + rr}L${x + w},${y + h}Z`;
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6D6D6] bg-[#FAF9F6] px-4 text-center">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#B8860B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
      <p className="text-sm text-[#292929]">{text}</p>
    </div>
  );
}

function Axes({
  labels,
  min,
  max,
  height,
  plotW,
  plotH,
  count,
  step,
}: {
  labels: string[];
  min: number;
  max: number;
  height: number;
  plotW: number;
  plotH: number;
  count: number;
  step: number;
}) {
  const ticks = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4);
  const y = (v: number) => PAD.t + plotH - ((v - min) / (max - min)) * plotH;
  return (
    <g>
      {ticks.map((t, i) => (
        <g key={i}>
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(t)}
            y2={y(t)}
            stroke={REPORT_COLORS.grey}
            strokeOpacity={t === 0 ? 1 : 0.8}
            strokeWidth={1}
            strokeDasharray={t === 0 ? undefined : "3 5"}
          />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={REPORT_COLORS.charcoal} fillOpacity={0.7}>
            {compact(t)}
          </text>
        </g>
      ))}
      {labels.map((l, i) =>
        i % step === 0 ? (
          <text
            key={`${l}-${i}`}
            x={PAD.l + (plotW / count) * (i + 0.5)}
            y={height - 9}
            textAnchor="middle"
            fontSize="11"
            fill={REPORT_COLORS.charcoal}
            fillOpacity={0.8}
          >
            {l}
          </text>
        ) : null,
      )}
    </g>
  );
}

export function Legend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-2 text-xs font-medium text-[#292929]">
      {series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5 rounded-full border border-[#D6D6D6] bg-[#FAF9F6] px-2.5 py-1">
          <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function ChartTooltip({ label, rows, xPct }: { label: string; rows: { name: string; color: string; value: string }[]; xPct: number }) {
  const shift = xPct < 22 ? "0%" : xPct > 78 ? "-100%" : "-50%";
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 min-w-[9.5rem] rounded-xl border border-[#B8860B]/60 bg-[#111111] px-3 py-2 text-xs text-[#FAF9F6] shadow-xl"
      style={{ left: `${xPct}%`, transform: `translateX(${shift})` }}
    >
      <p className="mb-1 font-bold text-[#E6B325]">{label}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="inline-flex items-center gap-1.5 text-[#D6D6D6]">
            <i className="inline-block h-2 w-2 rounded-full" style={{ background: r.color }} />
            {r.name}
          </span>
          <span className="font-semibold tabular-nums">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Text version of a chart for screen readers. */
function ChartSummary({ labels, series, values, format }: { labels: string[]; series: ChartSeries[]; values: number[][]; format: (n: number) => string }) {
  return (
    <ul className="sr-only">
      {labels.map((l, i) => (
        <li key={`${l}-${i}`}>
          {l}: {series.map((s, si) => `${s.name} ${format(values[si]?.[i] ?? 0)}`).join(", ")}
        </li>
      ))}
    </ul>
  );
}

/** Grouped or stacked vertical bars with a hover tooltip. */
export function BarChart({
  labels,
  series,
  values,
  format,
  stacked = false,
  height = 250,
  ariaLabel,
  emptyText = "No data for this period.",
}: AxisChartProps & { stacked?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const { min, max } = useScale(values, stacked);
  const all = values.flat();
  if (labels.length === 0 || all.every((v) => v === 0)) return <EmptyChart text={emptyText} />;

  const plotW = W - PAD.l - PAD.r;
  const plotH = height - PAD.t - PAD.b;
  const count = labels.length;
  const slot = plotW / count;
  const groupW = Math.min(slot * 0.78, 46);
  const barW = stacked ? groupW : groupW / series.length;
  const y = (v: number) => PAD.t + plotH - ((v - min) / (max - min)) * plotH;
  const step = Math.max(1, Math.ceil(count / 10));
  const cxOf = (i: number) => PAD.l + slot * (i + 0.5);

  return (
    <div onPointerLeave={() => setHover(null)}>
      <Legend series={series} />
      <div className="relative">
        {hover !== null && (
          <ChartTooltip
            label={labels[hover]}
            xPct={(cxOf(hover) / W) * 100}
            rows={series.map((s, si) => ({ name: s.name, color: s.color, value: format(values[si]?.[hover] ?? 0) }))}
          />
        )}
        <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
          <defs>
            {series.map((s, si) => (
              <linearGradient key={s.name} id={`${uid}-b${si}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={s.color} stopOpacity={1} />
                <stop offset="1" stopColor={s.color} stopOpacity={0.72} />
              </linearGradient>
            ))}
          </defs>
          <Axes labels={labels} min={min} max={max} height={height} plotW={plotW} plotH={plotH} count={count} step={step} />
          {hover !== null && <rect x={PAD.l + slot * hover} y={PAD.t} width={slot} height={plotH} rx={8} fill={REPORT_COLORS.gold} fillOpacity={0.12} />}
          {labels.map((label, i) => {
            const cx = cxOf(i);
            let acc = 0;
            const lastNonZero = stacked ? series.reduce((a, _, si) => ((values[si]?.[i] ?? 0) !== 0 ? si : a), -1) : -1;
            return (
              <g key={`${label}-${i}`} className="transition-opacity duration-150" opacity={hover === null || hover === i ? 1 : 0.55}>
                {series.map((s, si) => {
                  const v = values[si]?.[i] ?? 0;
                  if (v === 0) return null;
                  const x = stacked ? cx - groupW / 2 : cx - groupW / 2 + si * barW + 1;
                  const w = Math.max(stacked ? barW : barW - 2, 2);
                  const top = stacked ? y(acc + v) : y(Math.max(v, 0));
                  const bottom = stacked ? y(acc) : y(Math.min(v, 0));
                  if (stacked) acc += v;
                  const h = Math.max(bottom - top, 1);
                  const fill = `url(#${uid}-b${si})`;
                  if (v < 0) return <rect key={s.name} x={x} y={top} width={w} height={h} rx={4} fill={fill} />;
                  return <path key={s.name} d={topRoundedBar(x, top, w, h, stacked && si !== lastNonZero ? 0 : 5)} fill={fill} />;
                })}
              </g>
            );
          })}
          {labels.map((label, i) => (
            <rect
              key={`hit-${label}-${i}`}
              x={PAD.l + slot * i}
              y={PAD.t}
              width={slot}
              height={plotH}
              fill="transparent"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
            />
          ))}
        </svg>
      </div>
      <ChartSummary labels={labels} series={series} values={values} format={format} />
    </div>
  );
}

/** Smooth multi-series line chart with a soft area fill (supports negative values). */
export function LineChart({
  labels,
  series,
  values,
  format,
  height = 250,
  ariaLabel,
  emptyText = "No data for this period.",
  area,
}: AxisChartProps & { area?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const { min, max } = useScale(values, false);
  if (labels.length === 0 || values.flat().every((v) => v === 0)) return <EmptyChart text={emptyText} />;

  const plotW = W - PAD.l - PAD.r;
  const plotH = height - PAD.t - PAD.b;
  const count = labels.length;
  const x = (i: number) => PAD.l + (count === 1 ? plotW / 2 : (plotW * (i + 0.5)) / count);
  const y = (v: number) => PAD.t + plotH - ((v - min) / (max - min)) * plotH;
  const step = Math.max(1, Math.ceil(count / 10));
  const baseline = y(0);
  const showArea = area ?? series.length === 1;

  return (
    <div onPointerLeave={() => setHover(null)}>
      <Legend series={series} />
      <div className="relative">
        {hover !== null && (
          <ChartTooltip
            label={labels[hover]}
            xPct={(x(hover) / W) * 100}
            rows={series.map((s, si) => ({ name: s.name, color: s.color, value: format(values[si]?.[hover] ?? 0) }))}
          />
        )}
        <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
          <defs>
            {series.map((s, si) => (
              <linearGradient key={s.name} id={`${uid}-a${si}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={s.color} stopOpacity={0.35} />
                <stop offset="1" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <Axes labels={labels} min={min} max={max} height={height} plotW={plotW} plotH={plotH} count={count} step={step} />
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + plotH} stroke={REPORT_COLORS.darkGold} strokeWidth={1} strokeDasharray="4 4" />}
          {series.map((s, si) => {
            const pts = labels.map((_, i) => [x(i), y(values[si]?.[i] ?? 0)] as [number, number]);
            const line = smoothPath(pts);
            return (
              <g key={s.name}>
                {showArea && si === 0 && pts.length > 1 && (
                  <path d={`${line} L${pts[pts.length - 1][0]},${baseline} L${pts[0][0]},${baseline} Z`} fill={`url(#${uid}-a${si})`} />
                )}
                {pts.length > 1 && <path d={line} fill="none" stroke={s.color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />}
                {pts.map(([px, py], i) =>
                  count <= 31 || hover === i ? (
                    <circle key={i} cx={px} cy={py} r={hover === i ? 5 : 3.2} fill="#FFFFFF" stroke={s.color} strokeWidth={2} />
                  ) : null,
                )}
              </g>
            );
          })}
          {labels.map((label, i) => (
            <rect
              key={`hit-${label}-${i}`}
              x={count === 1 ? PAD.l : x(i) - plotW / count / 2}
              y={PAD.t}
              width={count === 1 ? plotW : plotW / count}
              height={plotH}
              fill="transparent"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
            />
          ))}
        </svg>
      </div>
      <ChartSummary labels={labels} series={series} values={values} format={format} />
    </div>
  );
}

/** Tiny trend line for KPI cards. Reads the same trend arrays the big charts use. */
export function Sparkline({ values, color, className = "" }: { values: number[]; color: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const hasData = values.length > 1 && values.some((v) => v !== 0);
  if (!hasData) {
    return (
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={`h-8 w-full ${className}`} aria-hidden="true">
        <line x1="0" x2="100" y1="26" y2="26" stroke={color} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, hi === lo ? 16 : 28 - ((v - lo) / span) * 24] as [number, number]);
  const line = smoothPath(pts);
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={`h-8 w-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={0.4} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L100,32 L0,32 Z`} fill={`url(#${uid}-s)`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Donut chart with a centre total and a legend showing each share. */
export function DonutChart({
  items,
  format,
  centerValue,
  centerLabel,
  ariaLabel,
  emptyText = "No data for this period.",
}: {
  items: { label: string; value: number; color: string; note?: string }[];
  format: (n: number) => string;
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
  emptyText?: string;
}) {
  const shown = items.filter((i) => i.value > 0);
  const total = shown.reduce((a, i) => a + i.value, 0);
  if (total <= 0) return <EmptyChart text={emptyText} />;

  const R = 38;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={ariaLabel}>
          <circle cx="50" cy="50" r={R} fill="none" stroke={REPORT_COLORS.grey} strokeOpacity={0.45} strokeWidth={12} />
          {shown.map((it) => {
            const len = (it.value / total) * C;
            const drawn = Math.max(len - (shown.length > 1 ? Math.min(2, len * 0.3) : 0), 0.001);
            const el = (
              <circle
                key={it.label}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={it.color}
                strokeWidth={12}
                strokeDasharray={`${drawn} ${C - drawn}`}
                strokeDashoffset={-offset}
              >
                <title>{`${it.label}: ${format(it.value)} (${Math.round((it.value / total) * 100)}%)`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="font-display text-lg leading-tight tabular-nums text-[#111111]">{centerValue}</span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#292929]/70">{centerLabel}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {shown.map((it) => (
          <li key={it.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex min-w-0 items-center gap-2">
              <i className="inline-block h-3 w-3 shrink-0 rounded-full ring-1 ring-[#111111]/10" style={{ background: it.color }} />
              <span className="truncate font-medium text-[#111111]">{it.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-[#292929]">
              {format(it.value)}
              <span className="ml-1.5 rounded-full bg-[#FAF9F6] px-1.5 py-0.5 text-[11px] font-bold text-[#B8860B] ring-1 ring-[#D6D6D6]">
                {Math.round((it.value / total) * 100)}%
              </span>
              {it.note ? <span className="ml-1.5 text-[11px] text-[#292929]/60">{it.note}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars with labels and values, e.g. top services or the enquiry funnel. */
export function HBarList({
  items,
  color = REPORT_COLORS.gold,
  format,
  emptyText = "No data for this period.",
  ranked = false,
}: {
  items: { label: string; value: number; note?: string }[];
  color?: string;
  format: (n: number) => string;
  emptyText?: string;
  ranked?: boolean;
}) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (items.length === 0 || max === 0) return <EmptyChart text={emptyText} />;
  return (
    <ul className="space-y-3.5">
      {items.map((item, i) => (
        <li key={item.label} className="flex items-start gap-3">
          {ranked && (
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#E6B325]">{i + 1}</span>
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate text-[13px] font-semibold text-[#111111]">{item.label}</span>
              <span className="shrink-0 tabular-nums text-[#292929]">
                <b className="font-bold text-[#111111]">{format(item.value)}</b>
                {item.note ? <span className="ml-1.5 text-[#292929]/60">{item.note}</span> : null}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#D6D6D6]/60">
              <div
                className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none"
                style={{ width: `${Math.max((item.value / max) * 100, item.value > 0 ? 3 : 0)}%`, background: `linear-gradient(90deg, ${color}, ${color}CC)` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One bar split into proportional parts, e.g. where each rupee of revenue went. */
export function SplitBar({
  segments,
  format,
  emptyText = "Nothing to split in this period.",
}: {
  segments: { label: string; value: number; color: string }[];
  format: (n: number) => string;
  emptyText?: string;
}) {
  const parts = segments.filter((s) => s.value > 0);
  const total = parts.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return <EmptyChart text={emptyText} />;
  return (
    <div>
      <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-[#D6D6D6]/50" role="img" aria-label={parts.map((p) => `${p.label} ${format(p.value)}`).join(", ")}>
        {parts.map((p) => (
          <div key={p.label} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label}: ${format(p.value)}`} />
        ))}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.label} className="rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] px-3 py-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-[#292929]">
              <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.label}
            </p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[#111111]">
              {format(p.value)} <span className="text-xs font-semibold text-[#B8860B]">{Math.round((p.value / total) * 100)}%</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Gold-gradient progress bars for the dark "Progress" panel. value is 0-100, or null when not measurable. */
export function ProgressBars({ items }: { items: { label: string; value: number | null; note?: string }[] }) {
  return (
    <ul className="space-y-5">
      {items.map((item) => {
        const v = item.value === null ? 0 : Math.max(0, Math.min(100, item.value));
        return (
          <li key={item.label}>
            <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{item.label}</span>
              <span className="font-display text-lg tabular-nums text-[#E6B325]">{item.value === null ? "—" : `${item.value}%`}</span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-[#111111] ring-1 ring-[#FAF9F6]/10"
              role="progressbar"
              aria-label={item.label}
              aria-valuenow={item.value === null ? undefined : v}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#B8860B] to-[#E6B325] shadow-[0_0_12px_rgba(230,179,37,0.55)] transition-all duration-500 motion-reduce:transition-none"
                style={{ width: `${v}%` }}
              />
            </div>
            {item.note && <p className="mt-1.5 text-[11px] text-[#D6D6D6]">{item.note}</p>}
          </li>
        );
      })}
    </ul>
  );
}
