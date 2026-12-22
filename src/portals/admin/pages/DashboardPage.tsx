
"use client";

import { BOOKING_STATUSES, BOOKING_STATUS_LABELS, type BookingStatusValue } from "@/lib/booking-constants";
import { formatIstDateTime } from "@/lib/booking-interval";
import { ENQUIRY_STATUSES, ENQUIRY_STATUS_LABELS, type EnquiryStatusValue } from "@/lib/enquiry-constants";
import StatusBadge from "@/portals/admin/components/StatusBadge";
import BookingParticleChart from "@/portals/admin/components/BookingParticleChart";
import { DonutChart, StatusBars, TrendChart, type StatusSlice } from "@/portals/admin/components/DashboardCharts";
import HoloCard from "@/portals/admin/components/HoloCard";
import PixelCard from "@/portals/admin/components/PixelCard";
import GhostFibers from "@/portals/admin/components/GhostFibers";
import type { AdminDashboardData } from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";

import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** The dashboard re-fetches this often (and when the tab becomes visible again). */
const POLL_MS = 30_000;

const BOOKING_COLORS: Record<BookingStatusValue, string> = {
  PENDING: "#f4d77c",
  UNDER_REVIEW: "#e6b325",
  QUOTATION_SHARED: "#38bdf8",
  CONFIRMED: "#34d399",
  STAFF_ASSIGNED: "#2dd4bf",
  COMPLETED: "#4ade80",
  CANCELLED: "#fb7185",
};

const ENQUIRY_COLORS: Record<EnquiryStatusValue, string> = {
  NEW: "#f4d77c",
  IN_PROGRESS: "#e6b325",
  CONTACTED: "#38bdf8",
  RESOLVED: "#34d399",
  CLOSED: "#a8a29e",
  SPAM: "#fb7185",
};

function formatEventDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "just now";
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d ago` : formatIstDateTime(new Date(iso));
}

/** Keeps the same array identity while its contents are unchanged, so chart animations don't restart on every refresh. */
function useStable<T>(value: T): T {
  const key = JSON.stringify(value);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => value, [key]);
}

interface FeedItem {
  id: string;
  at: string;
  icon: string;
  color: string;
  title: string;
  detail: string;
}

function buildActivityFeed(activity: AdminDashboardData["recentActivity"]): FeedItem[] {
  const items: FeedItem[] = [];

  for (const b of activity.bookings) {
    items.push({
      id: `booking-${b.id}`,
      at: b.submittedAt,
      icon: "▤",
      color: "#e6b325",
      title: `New booking ${b.referenceNumber}`,
      detail: `${b.fullName} · ${b.eventType} · event on ${formatEventDate(b.eventDate)}`,
    });
  }
  for (const e of activity.enquiries) {
    items.push({
      id: `enquiry-${e.id}`,
      at: e.submittedAt,
      icon: "✉",
      color: "#38bdf8",
      title: `New enquiry ${e.referenceNumber}`,
      detail: `${e.fullName} · ${ENQUIRY_STATUS_LABELS[e.status as EnquiryStatusValue] ?? e.status}`,
    });
  }
  for (const h of activity.statusChanges) {
    items.push({
      id: `status-${h.id}`,
      at: h.createdAt,
      icon: "⟳",
      color: "#34d399",
      title: `${h.referenceNumber} · ${h.fromStatus ? `${BOOKING_STATUS_LABELS[h.fromStatus]} → ` : ""}${BOOKING_STATUS_LABELS[h.toStatus]}`,
      detail: `${h.note ? `${h.note} · ` : ""}by ${h.changedBy}`,
    });
  }
  for (const a of activity.assignments) {
    const active = a.status === "ACTIVE";
    items.push({
      id: `assign-${a.id}`,
      at: active ? a.assignedAt : (a.replacedAt ?? a.assignedAt),
      icon: "♙",
      color: "#2dd4bf",
      title: `${a.staffName} (${a.staffCode}) ${active ? "assigned to" : a.status === "REPLACED" ? "replaced on" : "removed from"} ${a.referenceNumber}`,
      detail: a.replacementReason ?? (active ? "Staff assignment" : "Assignment ended"),
    });
  }

  return items.sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime()).slice(0, 10);
}

const shortcuts = [
  { title: "Booking Management", description: "Review customer requests", icon: "▤", href: "/admin/bookings" },
  { title: "Staff Management", description: "Manage your security team", icon: "♙", href: "/admin/staff" },
  { title: "Availability", description: "Manage staff schedules", icon: "◷", href: "/admin/availability" },
  { title: "Finance & Reports", description: "View financial information", icon: "₹", href: "/admin/finance" },
];

/* =========================================================
   LUXURY 3D GOLDEN COMMAND MATRIX

   1. Deep 3D perspective grid
   2. Intelligent connection network
   3. Golden laser sweeps and sparks
   4. Holographic security radar
========================================================= */

function HeroCommandGrid() {
  const nodes = [
    { x: 8, y: 28 },
    { x: 20, y: 52 },
    { x: 32, y: 20 },
    { x: 43, y: 42 },
    { x: 56, y: 17 },
    { x: 69, y: 38 },
    { x: 82, y: 19 },
    { x: 94, y: 48 },
    { x: 15, y: 82 },
    { x: 38, y: 76 },
    { x: 62, y: 80 },
    { x: 86, y: 76 },
  ];

  const connections = [
    [0, 1], [0, 2], [1, 3], [1, 8], [2, 3],
    [2, 4], [3, 4], [3, 5], [3, 9], [4, 5],
    [4, 6], [5, 6], [5, 10], [6, 7], [6, 11],
    [7, 11], [8, 9], [9, 10], [10, 11],
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <style jsx>{`
        .matrix-floor {
          position: absolute;
          inset: -35% -20% -75%;
          transform: perspective(650px) rotateX(62deg) scale(1.35);
          transform-origin: center center;
          background-image:
            linear-gradient(rgba(255,184,0,.24) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,184,0,.24) 1px, transparent 1px);
          background-size: 48px 48px;
          animation: matrix-drift 12s linear infinite;
          mask-image: linear-gradient(to bottom, transparent, black 25%, black 75%, transparent);
          -webkit-mask-image: linear-gradient(to bottom, transparent, black 25%, black 75%, transparent);
        }

        .matrix-floor-secondary {
          position: absolute;
          inset: -45% -20% -70%;
          transform: perspective(750px) rotateX(62deg) scale(1.5);
          background-image:
            linear-gradient(rgba(255,227,160,.09) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,227,160,.09) 1px, transparent 1px);
          background-size: 96px 96px;
          animation: matrix-drift 22s linear infinite reverse;
        }

        .matrix-horizon {
          position: absolute;
          left: 0;
          right: 0;
          top: 57%;
          height: 2px;
          background: linear-gradient(90deg, transparent, #9b6500, #ffe3a0, #ffb800, transparent);
          box-shadow: 0 0 15px #ffb800, 0 0 35px rgba(255,184,0,.55);
          opacity: .7;
          animation: horizon-glow 4s ease-in-out infinite;
        }

        .matrix-horizon::after {
          content: "";
          position: absolute;
          inset: -12px 0;
          background: linear-gradient(90deg, transparent, rgba(255,184,0,.16), transparent);
          filter: blur(12px);
        }

        .matrix-network-line {
          stroke: rgba(255,184,0,.34);
          stroke-width: .65;
          fill: none;
          stroke-dasharray: 3 5;
          animation: network-flow 7s linear infinite;
        }

        .matrix-node {
          position: absolute;
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #fff0b5;
          box-shadow: 0 0 7px 2px #ffb800, 0 0 20px rgba(255,184,0,.8);
          animation: node-bright 2.8s ease-in-out infinite;
        }

        .matrix-node::after {
          content: "";
          position: absolute;
          inset: -7px;
          border: 1px solid rgba(255,184,0,.55);
          border-radius: 50%;
          animation: node-ripple 3s ease-out infinite;
        }

        .matrix-laser {
          position: absolute;
          left: -35%;
          width: 170%;
          height: 2px;
          background: linear-gradient(90deg, transparent, rgba(255,184,0,.1), #fff0b5, #ffb800, transparent);
          box-shadow: 0 0 12px 2px rgba(255,184,0,.5);
          animation: laser-sweep 8s ease-in-out infinite;
        }

        .matrix-laser-vertical {
          position: absolute;
          top: -30%;
          bottom: -30%;
          left: 70%;
          width: 2px;
          background: linear-gradient(to bottom, transparent, #ffb800, #fff0b5, transparent);
          box-shadow: 0 0 15px rgba(255,184,0,.65);
          opacity: .6;
          transform: rotate(12deg);
          animation: vertical-laser 11s ease-in-out infinite;
        }

        .radar-ring {
          position: absolute;
          right: 7%;
          top: 50%;
          width: min(48vw, 370px);
          aspect-ratio: 1;
          border: 1px solid rgba(255,184,0,.17);
          border-radius: 50%;
          transform: translateY(-50%);
          box-shadow: inset 0 0 35px rgba(255,184,0,.035), 0 0 35px rgba(255,184,0,.035);
        }

        .radar-ring::before,
        .radar-ring::after {
          content: "";
          position: absolute;
          border: 1px solid rgba(255,184,0,.15);
          border-radius: 50%;
          inset: 12%;
        }

        .radar-ring::after {
          inset: 25%;
          border-color: rgba(255,227,160,.2);
        }

        .radar-sweep {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: conic-gradient(
            from 0deg,
            transparent 0deg,
            transparent 285deg,
            rgba(255,184,0,.02) 310deg,
            rgba(255,184,0,.24) 355deg,
            transparent 360deg
          );
          animation: radar-rotate 9s linear infinite;
        }

        .radar-crosshair {
          position: absolute;
          inset: 50% 0 auto;
          height: 1px;
          background: rgba(255,184,0,.13);
        }

        .radar-crosshair.vertical {
          inset: 0 auto 0 50%;
          width: 1px;
          height: auto;
        }

        .matrix-spark {
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #fff4ca;
          box-shadow: 0 0 10px 3px #ffb800;
          animation: spark-flash 3s ease-in-out infinite;
        }

        @keyframes matrix-drift {
          from { background-position: 0 0; }
          to { background-position: 0 96px; }
        }

        @keyframes horizon-glow {
          0%, 100% {
            opacity: .35;
            filter: brightness(.8);
          }
          50% {
            opacity: .95;
            filter: brightness(1.6);
          }
        }

        @keyframes network-flow {
          to { stroke-dashoffset: -32; }
        }

        @keyframes node-bright {
          0%, 100% {
            opacity: .35;
            transform: scale(.7);
          }
          50% {
            opacity: 1;
            transform: scale(1.35);
          }
        }

        @keyframes node-ripple {
          0% {
            opacity: .8;
            transform: scale(.5);
          }
          100% {
            opacity: 0;
            transform: scale(2.6);
          }
        }

        @keyframes laser-sweep {
          0% {
            top: 8%;
            opacity: 0;
          }
          15% {
            opacity: .85;
          }
          85% {
            opacity: .7;
          }
          100% {
            top: 95%;
            opacity: 0;
          }
        }

        @keyframes vertical-laser {
          0% {
            left: 30%;
            opacity: 0;
          }
          20% {
            opacity: .75;
          }
          80% {
            opacity: .65;
          }
          100% {
            left: 95%;
            opacity: 0;
          }
        }

        @keyframes radar-rotate {
          to { transform: rotate(360deg); }
        }

        @keyframes spark-flash {
          0%, 100% {
            opacity: .1;
            transform: scale(.5);
          }
          45% {
            opacity: 1;
            transform: scale(1.8);
          }
        }

        @media (max-width: 640px) {
          .radar-ring {
            right: -18%;
            width: 75vw;
            opacity: .55;
          }

          .matrix-floor {
            background-size: 36px 36px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .matrix-floor,
          .matrix-floor-secondary,
          .matrix-horizon,
          .matrix-network-line,
          .matrix-node,
          .matrix-node::after,
          .matrix-laser,
          .matrix-laser-vertical,
          .radar-sweep,
          .matrix-spark {
            animation: none !important;
          }
        }
      `}</style>

      {/* Deep layered 3D gold atmosphere */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_45%,rgba(255,184,0,0.16),transparent_48%),radial-gradient(ellipse_at_15%_90%,rgba(184,117,0,0.12),transparent_45%)]" />

      {/* 1. Perspective grid layers */}
      <div className="matrix-floor-secondary" />
      <div className="matrix-floor" />
      <div className="matrix-horizon" />

      {/* 2. Intelligent connection network */}
      <svg
        className="absolute inset-0 h-full w-full opacity-90"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {connections.map(([from, to], index) => (
          <line
            key={index}
            className="matrix-network-line"
            x1={nodes[from].x}
            y1={nodes[from].y}
            x2={nodes[to].x}
            y2={nodes[to].y}
            style={{ animationDelay: `${index * 0.25}s` }}
          />
        ))}
      </svg>

      {nodes.map((node, index) => (
        <span
          key={index}
          className="matrix-node"
          style={{
            left: `${node.x}%`,
            top: `${node.y}%`,
            animationDelay: `${index * 0.3}s`,
          }}
        />
      ))}

      {/* 3. Golden laser sweeps */}
      <div className="matrix-laser" />
      <div className="matrix-laser-vertical" />

      {/* Golden intersection sparks */}
      {[
        { left: "24%", top: "32%", delay: "0s" },
        { left: "48%", top: "19%", delay: "1s" },
        { left: "73%", top: "55%", delay: "1.8s" },
        { left: "88%", top: "30%", delay: "2.4s" },
        { left: "57%", top: "78%", delay: "1.3s" },
      ].map((spark, index) => (
        <span
          key={index}
          className="matrix-spark"
          style={{
            left: spark.left,
            top: spark.top,
            animationDelay: spark.delay,
          }}
        />
      ))}

      {/* 4. Holographic security radar */}
      <div className="radar-ring">
        <div className="radar-sweep" />
        <div className="radar-crosshair" />
        <div className="radar-crosshair vertical" />
      </div>

      {/* Fine digital overlay */}
      <div
        className="absolute inset-0 opacity-[0.13]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,227,160,.15) 1px,transparent 1px),linear-gradient(90deg,rgba(255,227,160,.15) 1px,transparent 1px)",
          backgroundSize: "90px 90px",
          maskImage: "linear-gradient(90deg,transparent,black 35%,black)",
          WebkitMaskImage: "linear-gradient(90deg,transparent,black 35%,black)",
        }}
      />

      {/* Keep heading area dark and readable */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#101010]/95 via-[#101010]/55 to-[#101010]/15" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#101010]/75 via-transparent to-[#101010]/25" />
    </div>
  );
}

/* =========================================================
   INTERACTIVE GLOW CARD
========================================================= */

/** Consistent heading block used by every dashboard card: gold eyebrow, title, optional subtitle and right-hand slot. */
function SectionHeader({
  eyebrow,
  title,
  subtitle,
  aside,
  className = "mb-5",
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#e6b325]">
          <span aria-hidden="true" className="h-px w-5 bg-[#e6b325]/70" />
          {eyebrow}
        </p>
        <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-white sm:text-xl">{title}</h2>
        {subtitle && <p className="mt-1 text-xs leading-relaxed text-stone-500">{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

function HeaderChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="whitespace-nowrap rounded-lg border border-[#e6b325]/20 bg-[#e6b325]/[0.06] px-3 py-1.5 text-xs font-medium text-[#f3d77e]">
      {children}
    </span>
  );
}

function GlowCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [position, setPosition] = useState({ x: 50, y: 50 });

  return (
    <motion.div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();

        setPosition({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
        });
      }}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717] transition-all duration-300 hover:-translate-y-1 hover:border-[#e6b325]/40 hover:shadow-[0_12px_45px_rgba(230,179,37,0.10)] ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at ${position.x}% ${position.y}%, rgba(230,179,37,0.10), transparent 42%)`,
      }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e6b325]/45 to-transparent" />
      {children}
    </motion.div>
  );
}

/* =========================================================
   EXISTING HERO SHIELD — UNCHANGED
========================================================= */

function HeroShield() {
  return (
    <div className="relative mx-auto flex h-[270px] w-[270px] items-center justify-center sm:h-[320px] sm:w-[320px]">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
        className="absolute inset-2 rounded-full border border-dashed border-[#e6b325]/25"
      />

      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
        className="absolute inset-7 rounded-full border border-[#e6b325]/15"
      >
        <span className="absolute -top-1 left-1/2 h-2 w-2 rounded-full bg-[#ffe28a] shadow-[0_0_15px_#e6b325]" />
        <span className="absolute bottom-8 right-1 h-1.5 w-1.5 rounded-full bg-[#e6b325] shadow-[0_0_12px_#e6b325]" />
      </motion.div>

      <motion.div
        animate={{ scale: [0.9, 1.12, 0.9], opacity: [0.25, 0.5, 0.25] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute h-48 w-48 rounded-full bg-[#e6b325]/20 blur-[65px] sm:h-60 sm:w-60"
      />

      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
      >
        <svg
          viewBox="0 0 220 240"
          className="h-full w-full overflow-visible drop-shadow-[0_0_25px_rgba(230,179,37,0.25)]"
          fill="none"
        >
          <defs>
            <linearGradient id="shieldGold" x1="30" y1="15" x2="190" y2="220">
              <stop offset="0%" stopColor="#fff2b0" />
              <stop offset="45%" stopColor="#e6b325" />
              <stop offset="100%" stopColor="#8d6616" />
            </linearGradient>

            <linearGradient id="shieldInside" x1="50" y1="35" x2="170" y2="205">
              <stop offset="0%" stopColor="#e6b325" stopOpacity=".18" />
              <stop offset="100%" stopColor="#e6b325" stopOpacity=".015" />
            </linearGradient>

            <filter id="shieldGlow">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path
            d="M110 10 L194 43 V105 C194 160 158 202 110 228 C62 202 26 160 26 105 V43 Z"
            fill="url(#shieldInside)"
            stroke="url(#shieldGold)"
            strokeWidth="2.5"
            filter="url(#shieldGlow)"
          />

          <path
            d="M110 26 L178 53 V104 C178 149 150 184 110 207 C70 184 42 149 42 104 V53 Z"
            stroke="#e6b325"
            strokeOpacity=".5"
            strokeWidth="1"
          />

          <path
            d="M110 53 L145 67 V104 C145 131 131 152 110 168 C89 152 75 131 75 104 V67 Z"
            fill="#e6b325"
            fillOpacity=".08"
            stroke="#e6b325"
            strokeOpacity=".35"
          />

          <path
            d="M84 111 L103 130 L140 91"
            stroke="url(#shieldGold)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#shieldGlow)"
          />

          <circle cx="110" cy="111" r="62" stroke="#e6b325" strokeOpacity=".12" />
        </svg>
      </motion.div>

      <motion.div
        animate={{ x: [0, 5, 0], y: [0, -5, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-0 top-10 rounded-xl border border-[#e6b325]/25 bg-[#111]/90 px-3 py-2 shadow-xl backdrop-blur-xl sm:-right-3"
      >
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#e6b325] shadow-[0_0_8px_#e6b325]" />
          <span className="text-[9px] font-semibold uppercase tracking-widest text-[#f1d47a]">
            Protection
          </span>
        </div>
      </motion.div>

      <motion.div
        animate={{ x: [0, -5, 0], y: [0, 5, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-12 left-0 rounded-xl border border-white/10 bg-[#111]/90 px-3 py-2 shadow-xl backdrop-blur-xl sm:-left-4"
      >
        <span className="text-[9px] font-semibold uppercase tracking-widest text-stone-300">
          Security Control
        </span>
      </motion.div>
    </div>
  );
}

/* =========================================================
   ADMIN DASHBOARD
========================================================= */

export default function Dashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (manual = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (manual) setRefreshing(true);

    try {
      const res = await fetch("/api/admin/dashboard?preset=all", {
        cache: "no-store",
        signal: controller.signal,
      });
      const json = (await res.json()) as ApiResponse<AdminDashboardData>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to load dashboard data.");
      }
      setData(json.data);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  /* Load on mount, then keep the figures fresh: poll while the tab is visible and refresh when it becomes visible again. */
  useEffect(() => {
    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      abortRef.current?.abort();
    };
  }, [load]);

  const totals = data?.totals;
  const b = totals?.bookings;
  const e = totals?.enquiries;
  const completedPct = b && b.total > 0 ? Math.round((b.COMPLETED / b.total) * 100) : 0;

  const share = (n: number | undefined, total: number | undefined) =>
    n !== undefined && total ? Math.min(100, Math.round((n / total) * 100)) : undefined;

  const stats: { label: string; value: number | undefined; hint: string; icon: string; share?: number }[] = [
    { label: "Total Customers", value: totals?.customers, hint: "Unique by phone number", icon: "♙" },
    { label: "Total Bookings", value: b?.total, hint: b ? `${b.CANCELLED} cancelled` : "", icon: "▤" },
    { label: "Total Enquiries", value: e?.total, hint: e ? `${e.SPAM} marked as spam` : "", icon: "✦" },
    { label: "Pending Bookings", value: b?.PENDING, hint: b ? `${b.UNDER_REVIEW} under review` : "", icon: "◷", share: share(b?.PENDING, b?.total) },
    { label: "Confirmed Bookings", value: b?.CONFIRMED, hint: b ? `${b.STAFF_ASSIGNED} with staff assigned` : "", icon: "✓", share: share(b?.CONFIRMED, b?.total) },
    { label: "Completed Bookings", value: b?.COMPLETED, hint: b ? `${completedPct}% of all bookings` : "", icon: "◆", share: share(b?.COMPLETED, b?.total) },
    { label: "Pending Enquiries", value: e?.NEW, hint: e ? `${e.IN_PROGRESS + e.CONTACTED} in progress or contacted` : "", icon: "✉", share: share(e?.NEW, e?.total) },
    { label: "Completed Enquiries", value: e?.RESOLVED, hint: e ? `${e.CLOSED} closed` : "", icon: "✔", share: share(e?.RESOLVED, e?.total) },
  ];

  const weeklySeries = useStable(data ? data.dailyTrend.map((p) => ({ label: p.label, value: p.bookings })) : null);
  const monthlySeries = useStable(data ? data.monthlyTrend.map((p) => ({ label: p.label, value: p.bookings })) : null);

  const bookingSlices: StatusSlice[] = BOOKING_STATUSES.map((st) => ({
    key: st,
    label: BOOKING_STATUS_LABELS[st],
    value: b?.[st] ?? 0,
    color: BOOKING_COLORS[st],
  }));
  const enquirySlices: StatusSlice[] = ENQUIRY_STATUSES.map((st) => ({
    key: st,
    label: ENQUIRY_STATUS_LABELS[st],
    value: e?.[st] ?? 0,
    color: ENQUIRY_COLORS[st],
  }));

  const feed = useMemo(() => (data ? buildActivityFeed(data.recentActivity) : []), [data]);
  const latestBookings = data?.recentActivity.bookings ?? [];
  const latestEnquiries = data?.recentActivity.enquiries ?? [];
  const waiting = loading && !data;
  const updatedAt = data ? new Date(data.generatedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null;

  return (
    <div className="relative min-h-screen space-y-6 overflow-hidden text-white sm:space-y-8">
      {/* AMBIENT BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <motion.div
          animate={{ x: [0, 50, 0], y: [0, 35, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -right-40 -top-40 h-[450px] w-[450px] rounded-full bg-[#e6b325]/[0.055] blur-[110px]"
        />

        <motion.div
          animate={{ x: [0, -45, 0], y: [0, 40, 0] }}
          transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-40 left-0 h-[400px] w-[400px] rounded-full bg-amber-500/[0.035] blur-[110px]"
        />
      </div>

      {/* PREMIUM COMMAND CENTRE HERO */}
      <motion.section
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, ease: "easeOut" }}
        className="group relative isolate min-h-[390px] overflow-hidden rounded-[28px] border border-[#e6b325]/25 bg-[#101010] shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:min-h-[420px]"
      >
        {/* FUTURISTIC COMMAND CENTRE IMAGE BACKGROUND */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src="/videos/images/admin-command-centre.png"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090909]/95 via-[#090909]/65 to-[#090909]/30" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(233,161,42,0.18),transparent_55%)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101010]/80 via-transparent to-[#101010]/30" />
        </div>

        {/* LUXURY 3D GOLDEN COMMAND MATRIX */}
        <HeroCommandGrid />

        {/* Existing soft gold atmosphere */}
        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_15%_10%,rgba(230,179,37,0.12),transparent_42%),radial-gradient(ellipse_at_90%_80%,rgba(230,179,37,0.10),transparent_38%)]" />

        {/* Existing shimmer */}
        <motion.div
          animate={{ x: ["-120%", "220%"] }}
          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          className="pointer-events-none absolute inset-y-0 z-[2] w-1/3 skew-x-[-25deg] bg-gradient-to-r from-transparent via-white/[0.045] to-transparent"
        />

        <div className="absolute left-0 right-0 top-0 z-[3] h-px bg-gradient-to-r from-transparent via-[#ffe28a] to-transparent opacity-80" />

        {/* EXISTING HERO CONTENT — PRESERVED */}
        <div className="relative z-10 grid min-h-[390px] items-center gap-5 px-6 py-8 sm:min-h-[420px] sm:px-10 lg:grid-cols-[1.15fr_0.85fr] lg:px-12">
          <div className="relative z-20 max-w-2xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="mb-6 inline-flex items-center gap-3 rounded-full border border-[#e6b325]/25 bg-[#e6b325]/[0.07] px-4 py-2"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#e6b325] opacity-60" />
                <span className="relative h-2 w-2 rounded-full bg-[#e6b325]" />
              </span>

              <span className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#f3d77e] sm:text-[10px]">
                Salem Bouncers · Admin Console
              </span>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-3 text-xs font-medium uppercase tracking-[0.28em] text-stone-500"
            >
              Welcome to your command centre
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.7 }}
              className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[58px]"
            >
              Command
              <span className="block bg-gradient-to-r from-[#fff2b7] via-[#e6b325] to-[#a87511] bg-clip-text pb-2 text-transparent">
                Every Detail.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55, duration: 0.6 }}
              className="mt-4 max-w-lg text-sm leading-7 text-stone-400 sm:text-base"
            >
              Your central workspace for managing bookings, coordinating your
              security team and overseeing every event with confidence.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.6 }}
              className="mt-7 flex flex-wrap gap-3"
            >
              <motion.a
                href="/admin/bookings"
                whileHover={{ y: -3, scale: 1.025 }}
                whileTap={{ scale: 0.97 }}
                className="group/button relative inline-flex items-center gap-3 overflow-hidden rounded-xl bg-gradient-to-r from-[#f4d77c] via-[#e6b325] to-[#bd891a] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#17130a] shadow-[0_8px_30px_rgba(230,179,37,0.18)] transition-shadow hover:shadow-[0_8px_35px_rgba(230,179,37,0.35)]"
              >
                <span className="absolute inset-0 translate-x-[-120%] skew-x-[-20deg] bg-white/30 transition-transform duration-700 group-hover/button:translate-x-[120%]" />
                <span className="relative">Manage Bookings</span>
                <span className="relative text-base">↗</span>
              </motion.a>

              <motion.a
                href="/admin/staff"
                whileHover={{ y: -3, scale: 1.025 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.035] px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-stone-200 backdrop-blur-md transition-all hover:border-[#e6b325]/50 hover:bg-[#e6b325]/[0.08] hover:text-[#f5d77e]"
              >
                Manage Staff
                <span className="text-base">→</span>
              </motion.a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
              className="mt-8 flex flex-wrap gap-x-5 gap-y-3"
            >
              {["Bookings", "Team Coordination", "Event Management"].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-[#e6b325]" />
                  <span className="text-[9px] font-medium uppercase tracking-[0.14em] text-stone-500">
                    {item}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.85, x: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={{ delay: 0.35, duration: 0.9, ease: "easeOut" }}
            className="relative mx-auto flex w-full max-w-[390px] items-center justify-center"
          >
            {/* <HeroShield /> */}

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 }}
              className="absolute -bottom-1 left-1/2 w-[220px] -translate-x-1/2 rounded-xl border border-white/10 bg-black/65 px-4 py-3 text-center shadow-2xl backdrop-blur-xl"
            >
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-stone-500">
                Salem Bouncers
              </p>
              <p className="mt-1 text-xs font-semibold tracking-wide text-[#f1d47a]">
                Security Management
              </p>
            </motion.div>
          </motion.div>
        </div>

        <div className="absolute bottom-0 left-0 z-10 h-[2px] w-full bg-gradient-to-r from-transparent via-[#e6b325]/70 to-transparent" />
      </motion.section>

      {/* BUSINESS OVERVIEW */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#e6b325]">
              <span aria-hidden="true" className="h-px w-5 bg-[#e6b325]/70" />
              At a glance
            </p>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[#111111] sm:text-xl">Business Overview</h2>
            <p className="mt-1 text-xs text-stone-500">Live figures from your database</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e6b325]/20 bg-[#e6b325]/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#e6b325]">
              <span className="relative flex h-1.5 w-1.5">
                <span className={`absolute inline-flex h-full w-full rounded-full bg-[#e6b325] opacity-60 ${error ? "" : "animate-ping"}`} />
                <span className="relative h-1.5 w-1.5 rounded-full bg-[#e6b325]" />
              </span>
              {updatedAt ? `Live · updated ${updatedAt}` : waiting ? "Loading…" : "Not loaded"}
            </span>
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={refreshing || waiting}
              className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-stone-200 transition hover:border-[#e6b325]/50 hover:text-[#f5d77e] disabled:opacity-50"
            >
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            <span>
              {data ? "Couldn't refresh the dashboard — showing the last loaded figures. " : "Couldn't load the dashboard. "}
              {error}
            </span>
            <button
              type="button"
              onClick={() => void load(true)}
              className="rounded-lg border border-rose-400/40 px-3 py-1.5 font-semibold text-rose-100 transition hover:bg-rose-500/20"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-4">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: index * 0.07, duration: 0.5 }}
              className="h-full"
            >
              <HoloCard className="h-full min-h-[170px]">
                <div className="relative z-10 flex h-full min-h-[170px] flex-col justify-between p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-stone-300">{stat.label}</span>

                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e6b325]/30 bg-[#e6b325]/15 text-xl text-[#ffe28a] shadow-[0_0_18px_rgba(230,179,37,0.12)]">
                      {stat.icon}
                    </span>
                  </div>

                  <div>
                    {stat.value === undefined ? (
                      waiting ? (
                        <span className="mt-5 block h-10 w-20 animate-pulse rounded-lg bg-white/10" aria-label="Loading" />
                      ) : (
                        <p className="mt-5 font-display text-4xl font-bold tracking-tight text-stone-500">—</p>
                      )
                    ) : (
                      <motion.p
                        key={stat.value}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 }}
                        className="mt-5 bg-gradient-to-r from-white via-[#fff0b5] to-[#e6b325] bg-clip-text font-display text-4xl font-bold tracking-tight text-transparent"
                      >
                        {stat.value.toLocaleString("en-IN")}
                      </motion.p>
                    )}

                    {stat.share !== undefined ? (
                      <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/15" role="presentation">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-[#a87511] via-[#e6b325] to-[#fff0b5]"
                          initial={{ width: 0 }}
                          animate={{ width: `${stat.share}%` }}
                          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
                        />
                      </div>
                    ) : (
                      <div className="mt-4 h-px bg-white/15" />
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-stone-300">{stat.hint || "\u00A0"}</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ffe28a] shadow-[0_0_10px_#e6b325]" />
                    </div>
                  </div>
                </div>
              </HoloCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CHART AND OPERATIONS */}
      <section className="grid grid-cols-1 gap-5 lg:gap-6 xl:grid-cols-3">
        <GlowCard className="p-5 sm:p-6 xl:col-span-2">
          <SectionHeader
            eyebrow="Activity"
            title="Booking Activity"
            subtitle="Golden sand flowing through glass tubes"
            aside={<HeaderChip>Particle Visualization</HeaderChip>}
            className="mb-0"
          />

          {weeklySeries && monthlySeries ? (
            <BookingParticleChart
              weeklyData={weeklySeries}
              monthlyData={monthlySeries}
              weeklyBadge="7 days"
              monthlyBadge="6 months"
            />
          ) : (
            <div className="mt-5 grid h-[290px] place-items-center rounded-xl border border-white/10 bg-black/20 text-xs text-stone-400">
              {waiting ? "Loading booking activity…" : "Booking activity is unavailable right now."}
            </div>
          )}
        </GlowCard>

        {/* OPERATIONS */}
        <GlowCard className="p-5 sm:p-6">
          <SectionHeader eyebrow="Shortcuts" title="Operations" subtitle="Management shortcuts" className="mb-0" />

          <div className="relative mt-6 space-y-3">
            {shortcuts.map((item, index) => (
              <motion.a
                key={item.title}
                href={item.href}
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ x: 5, scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
                className="block"
              >
                <PixelCard className="min-h-[82px]">
                  <div className="flex items-center gap-3 bg-[#111111]/75 p-4 transition-colors duration-300 group-hover/pixel:bg-[#111111]/90">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e6b325]/40 bg-[#e6b325]/15 text-lg font-bold text-[#ffe28a] shadow-[0_0_12px_rgba(230,179,37,0.12)] transition-all duration-300 group-hover/pixel:border-[#ffe28a]/70 group-hover/pixel:bg-[#e6b325]/25">
                      {item.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        {item.title}
                      </p>

                      <p className="mt-1 text-[11px] font-medium text-[#e5dfd0] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        {item.description}
                      </p>
                    </div>

                    <span className="text-lg font-bold text-[#ffe28a] transition-all duration-300 group-hover/pixel:translate-x-1 group-hover/pixel:text-white">
                      →
                    </span>
                  </div>
                </PixelCard>
              </motion.a>
            ))}
          </div>
        </GlowCard>
      </section>

      {/* TRENDS AND STATUS BREAKDOWN */}
      <section className="grid grid-cols-1 gap-5 lg:gap-6 xl:grid-cols-3">
        <GlowCard className="p-5 sm:p-6 xl:col-span-2">
          <SectionHeader
            eyebrow="Trends"
            title="Monthly Trends"
            subtitle="Bookings and enquiries received, last 6 months"
            aside={
              <HeaderChip>
                {data
                  ? `${data.monthlyTrend.reduce((n, p) => n + p.bookings, 0)} bookings · ${data.monthlyTrend.reduce((n, p) => n + p.enquiries, 0)} enquiries`
                  : "—"}
              </HeaderChip>
            }
          />
          {data ? (
            <TrendChart points={data.monthlyTrend} />
          ) : (
            <div className="grid min-h-[260px] place-items-center rounded-xl border border-white/10 bg-black/20 text-xs text-stone-400">
              {waiting ? "Loading trends…" : "Trends are unavailable right now."}
            </div>
          )}
        </GlowCard>

        <GlowCard className="p-5 sm:p-6">
          <SectionHeader
            eyebrow="Breakdown"
            title="Booking Status"
            subtitle="All bookings by current status"
            aside={data ? <HeaderChip>{b?.total ?? 0} total</HeaderChip> : undefined}
          />
          {data ? (
            <StatusBars slices={bookingSlices} total={b?.total ?? 0} emptyText="No bookings yet. The status breakdown appears once bookings are received." />
          ) : (
            <div className="grid min-h-[260px] place-items-center rounded-xl border border-white/10 bg-black/20 text-xs text-stone-400">
              {waiting ? "Loading…" : "Unavailable right now."}
            </div>
          )}
        </GlowCard>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:gap-6 xl:grid-cols-3">
        <GlowCard className="p-5 sm:p-6">
          <SectionHeader
            eyebrow="Breakdown"
            title="Enquiry Status"
            subtitle="All enquiries by current status"
            aside={data ? <HeaderChip>{e?.total ?? 0} total</HeaderChip> : undefined}
          />
          {data ? (
            <DonutChart slices={enquirySlices} total={e?.total ?? 0} centerLabel="Enquiries" emptyText="No enquiries yet. The status breakdown appears once enquiries are received." />
          ) : (
            <div className="grid min-h-[220px] place-items-center rounded-xl border border-white/10 bg-black/20 text-xs text-stone-400">
              {waiting ? "Loading…" : "Unavailable right now."}
            </div>
          )}
        </GlowCard>

        <GlowCard className="p-5 sm:p-6 xl:col-span-2">
          <SectionHeader
            eyebrow="Live feed"
            title="Recent Activity"
            subtitle="Latest submissions, status updates and staff assignments"
            aside={data && feed.length > 0 ? <HeaderChip>Latest {feed.length}</HeaderChip> : undefined}
            className="mb-4"
          />

          {waiting ? (
            <div className="space-y-3" aria-busy="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-white/[0.06]" />
              ))}
            </div>
          ) : feed.length === 0 ? (
            <div className="grid min-h-[180px] place-items-center rounded-xl border border-dashed border-white/10 bg-black/20 text-xs text-stone-400">
              No activity yet. New bookings, enquiries and status updates will appear here.
            </div>
          ) : (
            <ol className="relative space-y-1 pr-1 [scrollbar-width:thin] xl:max-h-[470px] xl:overflow-y-auto">
              {feed.map((item, index) => (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/[0.04]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-base"
                    style={{ borderColor: `${item.color}55`, background: `${item.color}1f`, color: item.color }}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-white">{item.title}</p>
                    <p className="break-words text-xs text-stone-400">{item.detail}</p>
                  </div>
                  <time
                    dateTime={item.at}
                    title={formatIstDateTime(new Date(item.at))}
                    className="shrink-0 pt-0.5 text-[10px] uppercase tracking-wider text-stone-500"
                  >
                    {timeAgo(item.at)}
                  </time>
                </motion.li>
              ))}
            </ol>
          )}
        </GlowCard>
      </section>

      {/* LATEST REQUESTS - RICH GOLD GHOST FIBERS */}
      <motion.section
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="group relative isolate overflow-hidden rounded-2xl border border-[#FFB800]/25 bg-[#101010] shadow-[0_15px_55px_rgba(0,0,0,0.25)] transition-all duration-500 hover:border-[#FFB800]/45 hover:shadow-[0_0_40px_rgba(255,184,0,0.09)]"
      >
        <div className="pointer-events-none absolute inset-0 z-0">
          <GhostFibers
            color="#FFB800"
            density={85}
            speed={0.85}
            className="opacity-100"
          />
        </div>

        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_15%_50%,rgba(255,184,0,0.13),transparent_45%),radial-gradient(ellipse_at_85%_50%,rgba(255,184,0,0.10),transparent_45%)]" />

        <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[#101010]/80 via-[#101010]/55 to-[#101010]/80" />

        <div className="pointer-events-none absolute left-0 right-0 top-0 z-[3] h-px bg-gradient-to-r from-transparent via-[#FFE3A0] to-transparent opacity-80" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#111111]/30 p-5 backdrop-blur-[3px] sm:p-6">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FFB800]">
                <span aria-hidden="true" className="h-px w-5 bg-[#FFB800]/70" />
                Bookings
              </p>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-white sm:text-xl">
                Latest Requests
              </h2>
              <p className="mt-1 text-xs text-stone-300">
                Recently received customer bookings
              </p>
            </div>

            <a
              href="/admin/bookings"
              className="group/button relative overflow-hidden rounded-lg border border-[#FFB800]/40 bg-[#111111]/60 px-4 py-2 text-xs font-semibold text-[#FFE3A0] backdrop-blur-md transition-all duration-300 hover:border-[#FFE3A0] hover:bg-[#FFB800] hover:text-black hover:shadow-[0_0_20px_rgba(255,184,0,0.3)]"
            >
              <span className="relative z-10">
                View All Bookings →
              </span>
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead>
                <tr className="border-b border-white/[0.08] bg-black/35">
                  {["Booking ID", "Customer", "Event", "Event Date", "Status"].map(
                    (heading) => (
                      <th
                        key={heading}
                        className="px-5 py-4 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#FFB800]"
                      >
                        {heading}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {latestBookings.map((booking, index) => (
                  <motion.tr
                    key={booking.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.08 }}
                    className="border-b border-white/[0.06] bg-[#111111]/35 transition-colors duration-300 hover:bg-[#FFB800]/[0.09]"
                  >
                    <td className="px-5 py-4 text-sm font-semibold text-[#FFE3A0]">
                      {booking.referenceNumber}
                    </td>

                    <td className="px-5 py-4 text-sm font-semibold text-white">
                      {booking.fullName}
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-200">
                      {booking.eventType}
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-200">
                      {formatEventDate(booking.eventDate)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={booking.status} />
                    </td>
                  </motion.tr>
                ))}

                {waiting && (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-sm text-stone-400">
                      Loading booking requests…
                    </td>
                  </tr>
                )}

                {!waiting && latestBookings.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-sm text-stone-400"
                    >
                      {error && !data ? "Booking requests couldn't be loaded." : "No booking requests available."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-px bg-gradient-to-r from-transparent via-[#FFB800]/60 to-transparent" />
      </motion.section>

      {/* LATEST ENQUIRIES */}
      <GlowCard className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] p-5 sm:p-6">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#e6b325]">
              <span aria-hidden="true" className="h-px w-5 bg-[#e6b325]/70" />
              Enquiries
            </p>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-white sm:text-xl">Latest Enquiries</h2>
            <p className="mt-1 text-xs text-stone-500">Recently received customer enquiries</p>
          </div>

          <a
            href="/admin/enquiries"
            className="rounded-lg border border-[#e6b325]/30 bg-[#111111]/60 px-4 py-2 text-xs font-semibold text-[#ffe3a0] transition-all duration-300 hover:border-[#ffe3a0] hover:bg-[#e6b325] hover:text-black"
          >
            View All Enquiries →
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
            <thead>
              <tr className="border-b border-white/[0.08] bg-black/35">
                {["Reference", "Customer", "Submitted", "Status"].map((heading) => (
                  <th key={heading} className="px-5 py-4 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#FFB800]">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {latestEnquiries.map((enquiry) => (
                <tr key={enquiry.id} className="border-b border-white/[0.06] transition-colors duration-300 hover:bg-[#FFB800]/[0.07]">
                  <td className="px-5 py-4 text-sm font-semibold text-[#FFE3A0]">{enquiry.referenceNumber}</td>
                  <td className="px-5 py-4 text-sm font-semibold text-white">{enquiry.fullName}</td>
                  <td className="px-5 py-4 text-sm text-stone-200">{formatIstDateTime(new Date(enquiry.submittedAt))}</td>
                  <td className="px-5 py-4">
                    <StatusBadge status={enquiry.status} />
                  </td>
                </tr>
              ))}

              {waiting && (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-sm text-stone-400">
                    Loading enquiries…
                  </td>
                </tr>
              )}

              {!waiting && latestEnquiries.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-sm text-stone-400">
                    {error && !data ? "Enquiries couldn't be loaded." : "No enquiries received yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlowCard>

      {/* FOOTER */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 text-[10px] uppercase tracking-[0.15em] text-stone-600">
        <span>Salem Bouncers · Administration</span>
        <span>Security Operations Dashboard</span>
      </div>
    </div>
  );
}