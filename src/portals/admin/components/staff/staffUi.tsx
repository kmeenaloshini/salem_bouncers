"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/utils/cn";

/**
 * Shared visual primitives for the Admin Staff screen (Consultancy + Packages tabs).
 * Palette: Royal Gold #E6B325 · Deep Gold #B8860B · Pure Black #111111 · Charcoal #292929 · Ash Grey #D6D6D6 · Ivory #FAF9F6
 */

/* ───────────────────────── icons ───────────────────────── */

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5L20 7",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
  refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
  users: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  rupee: "M6 4h12M6 9h12M9 4c5 0 7 2 7 5s-2 5-7 5l7 6",
  briefcase: "M3 7h18v13H3zM8 7V4h8v3M3 13h18",
  camera: "M4 8h3l2-3h6l2 3h3v12H4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  layers: "M12 3 3 8l9 5 9-5zM3 13l9 5 9-5",
  package: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  star: "M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  tag: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ n, size = 16, className }: { n: IconName; size?: number; className?: string }) {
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

/* ───────────────────────── class tokens ───────────────────────── */

export const FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B325] focus-visible:ring-offset-1";

export const BTN_GOLD = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6B325] px-4 py-2.5 text-sm font-bold text-[#111111] shadow-md shadow-[#B8860B]/30 transition hover:bg-[#B8860B] hover:text-[#FAF9F6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#E6B325] disabled:hover:text-[#111111]",
  FOCUS,
);

export const BTN_OUTLINE = cn(
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6D6D6] bg-white px-3.5 py-2 text-sm font-semibold text-[#111111] transition hover:border-[#B8860B] hover:bg-[#FAF9F6] hover:text-[#B8860B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  FOCUS,
);

export const INPUT =
  "w-full rounded-xl border border-[#D6D6D6] bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#292929]/45 transition focus:border-[#E6B325] focus:outline-none focus:ring-4 focus:ring-[#E6B325]/20 disabled:opacity-60";

/* ───────────────────────── small blocks ───────────────────────── */

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : (parts[0][1] ?? "");
  return (first + second).toUpperCase();
}

export function Avatar({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl?: string | null;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "h-16 w-16 text-xl" : "h-11 w-11 text-sm";
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={name}
        className={cn("shrink-0 rounded-full object-cover ring-2 ring-[#E6B325] ring-offset-2 ring-offset-transparent", box)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#E6B325] to-[#B8860B] font-bold text-[#111111] shadow-inner",
        box,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Active / Inactive indicator. */
export function StatusPill({ active, activeLabel = "Active", inactiveLabel = "Inactive" }: { active: boolean; activeLabel?: string; inactiveLabel?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        active ? "bg-[#111111] text-[#E6B325]" : "bg-[#D6D6D6] text-[#292929]",
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-[#E6B325]" : "bg-[#292929]/60")} />
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

/** Small tag chip. tone: gold (highlight), dark, ash (muted). */
export function Chip({
  children,
  tone = "ash",
  icon,
}: {
  children: React.ReactNode;
  tone?: "gold" | "dark" | "ash";
  icon?: IconName;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
        tone === "gold" && "border border-[#B8860B] bg-[#E6B325]/15 text-[#111111]",
        tone === "dark" && "bg-[#292929] text-[#E6B325]",
        tone === "ash" && "bg-[#D6D6D6] text-[#292929]",
      )}
    >
      {icon && <Icon n={icon} size={10} />}
      {children}
    </span>
  );
}

/** Accessible on/off switch used directly in lists (replaces the bare checkbox). */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition",
        FOCUS,
        checked ? "border-[#B8860B] bg-[#E6B325]" : "border-[#D6D6D6] bg-[#D6D6D6]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block h-4 w-4 rounded-full shadow transition-transform duration-200",
          checked ? "translate-x-6 bg-[#111111]" : "translate-x-1 bg-white",
        )}
      />
    </button>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "light",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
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
      {hint && <p className={cn("mt-2 text-xs", dark ? "text-[#D6D6D6]" : "text-[#292929]/70")}>{hint}</p>}
    </div>
  );
}

/** Success / error message. Keeps role=status / role=alert from the original screen. */
export function Banner({
  kind,
  children,
  onDismiss,
}: {
  kind: "ok" | "error";
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  const ok = kind === "ok";
  return (
    <div
      role={ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-3.5 text-sm shadow-sm",
        ok
          ? "border-[#B8860B] bg-[#111111] text-[#FAF9F6]"
          : "border-red-200 border-l-4 border-l-red-600 bg-red-50 text-red-800",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full",
          ok ? "bg-[#E6B325] text-[#111111]" : "bg-red-600 text-white",
        )}
      >
        <Icon n={ok ? "check" : "alert"} size={13} />
      </span>
      <p className={cn("flex-1 font-medium", ok && "text-[#E6B325]")}>{children}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className={cn("rounded p-1 transition", ok ? "text-[#D6D6D6] hover:text-[#E6B325]" : "text-red-700 hover:text-red-900", FOCUS)}
        >
          <Icon n="close" size={14} />
        </button>
      )}
    </div>
  );
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 min-[640px]:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 animate-pulse rounded-full bg-[#D6D6D6]/70" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#D6D6D6]/70" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-[#D6D6D6]/50" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full animate-pulse rounded bg-[#D6D6D6]/50" />
          <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[#D6D6D6]/50" />
          <div className="mt-4 h-9 w-full animate-pulse rounded-xl bg-[#D6D6D6]/60" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, hint, children }: { icon: IconName; title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#B8860B]/50 bg-white p-10 text-center shadow-sm">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#111111] text-[#E6B325]">
        <Icon n={icon} size={26} />
      </span>
      <p className="mt-4 text-base font-semibold text-[#111111]">{title}</p>
      {hint && <p className="mt-1 text-sm text-[#292929]/70">{hint}</p>}
      {children}
    </div>
  );
}

/* ───────────────────────── form pieces ───────────────────────── */

export function FormSection({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#111111] text-[#E6B325]">
          <Icon n={icon} size={15} />
        </span>
        <div>
          <h3 className="!text-sm !normal-case !tracking-normal font-sans font-bold text-[#111111]">{title}</h3>
          {hint && <p className="text-xs text-[#292929]/70">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Label + control. The label wraps the control so they are associated. */
export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-semibold text-[#292929]">{label}</span>
      {children}
    </label>
  );
}

/** Selectable chip backed by a real checkbox (services, staff picks). */
export function CheckChip({
  checked,
  onChange,
  disabled,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("relative block", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={onChange} />
      <span
        className={cn(
          "flex items-center gap-2 rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#292929] transition",
          "hover:border-[#B8860B]",
          "peer-checked:border-[#E6B325] peer-checked:bg-[#111111] peer-checked:text-[#E6B325]",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-[#E6B325] peer-disabled:opacity-50",
          "peer-checked:[&_.box]:border-[#E6B325] peer-checked:[&_.box]:bg-[#E6B325] peer-checked:[&_svg]:opacity-100",
        )}
      >
        <span className="box grid h-4 w-4 shrink-0 place-items-center rounded border border-[#B8860B] text-[#111111] transition">
          <Icon n="check" size={11} className="opacity-0" />
        </span>
        <span className="min-w-0 break-words">{children}</span>
      </span>
    </label>
  );
}

/** Checkbox rendered as a switch row inside forms. */
export function ToggleRow({
  checked,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] px-3.5 py-3 transition hover:border-[#B8860B]">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[#111111]">{title}</span>
        {hint && <span className="block text-xs text-[#292929]/70">{hint}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full border border-[#D6D6D6] bg-[#D6D6D6] transition",
          "peer-checked:border-[#B8860B] peer-checked:bg-[#E6B325] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E6B325] peer-focus-visible:ring-offset-1",
          "peer-checked:[&>span]:translate-x-5 peer-checked:[&>span]:bg-[#111111]",
        )}
      >
        <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200" />
      </span>
    </label>
  );
}

/* ───────────────────────── dialog ───────────────────────── */

export function PremiumDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    const frame = requestAnimationFrame(() => setShown(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center bg-[#111111]/70 backdrop-blur-sm transition-opacity duration-200 sm:items-center sm:p-4",
        shown ? "opacity-100" : "opacity-0",
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#FAF9F6] shadow-2xl transition duration-300 ease-out sm:max-w-3xl sm:rounded-3xl",
          shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0",
        )}
      >
        <div className="relative shrink-0 overflow-hidden bg-[#111111] px-5 py-4 text-[#FAF9F6]">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full border border-[#E6B325]/30" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-2xl text-[#FAF9F6]">
                {title}
              </h2>
              {subtitle && <p className="mt-0.5 text-xs text-[#D6D6D6]">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn("rounded-lg p-2 text-[#D6D6D6] transition hover:bg-[#292929] hover:text-[#E6B325]", FOCUS)}
            >
              <Icon n="close" size={18} />
            </button>
          </div>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
        </div>
        {children}
      </div>
    </div>
  );
}

/** Scrollable body of a dialog form. */
export function DialogBody({ children }: { children: React.ReactNode }) {
  return <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">{children}</div>;
}

/** Sticky footer of a dialog form. */
export function DialogFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#D6D6D6] bg-white p-4 sm:flex-row sm:justify-end">
      {children}
    </div>
  );
}