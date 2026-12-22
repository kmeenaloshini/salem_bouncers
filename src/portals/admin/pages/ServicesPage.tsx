"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Ban,
  Briefcase,
  CalendarCheck,
  Check,
  Clapperboard,
  Crown,
  EllipsisVertical,
  HandHeart,
  HeartHandshake,
  Info,
  Layers,
  LayoutGrid,
  Package,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import Modal from "@/components/shared/Modal";
import { clearBookingCatalogCache } from "@/lib/api/booking-client";
import {
  ADMIN_CACHE_KEYS,
  fetchAdminCached,
  invalidateAdminCache,
  peekAdminCache,
} from "@/lib/api/client";
import type { AdminServiceItem, AdminServiceListData } from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";

interface ServiceFormState {
  name: string;
  slug: string;
  icon: string;
  description: string;
  sortOrder: string;
  isActive: boolean;
}

function emptyServiceForm(): ServiceFormState {
  return {
    name: "",
    slug: "",
    icon: "🛡️",
    description: "",
    sortOrder: "0",
    isActive: true,
  };
}

function formFromService(item: AdminServiceItem): ServiceFormState {
  return {
    name: item.name,
    slug: item.slug,
    icon: item.icon,
    description: item.description,
    sortOrder: String(item.sortOrder),
    isActive: item.isActive,
  };
}

function suggestServiceSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function getServiceCategoryIcon(item: Pick<AdminServiceItem, "slug" | "name">): LucideIcon {
  const key = `${item.slug} ${item.name}`.toLowerCase();
  if (key.includes("vip") || key.includes("celebrity")) return Crown;
  if (key.includes("wedding")) return HeartHandshake;
  if (key.includes("stage") || key.includes("decor")) return Clapperboard;
  if (key.includes("welcome") || key.includes("host")) return HandHeart;
  if (key.includes("lady") || key.includes("female") || key.includes("women")) return Shield;
  if (key.includes("pso") || key.includes("personal")) return BadgeCheck;
  if (key.includes("corporate")) return Briefcase;
  if (key.includes("crowd") || key.includes("event")) return Users;
  return ShieldCheck;
}

export default function ServicesAdminPage() {
  const [data, setData] = useState<AdminServiceListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const hasDataRef = useRef(false);
  hasDataRef.current = Boolean(data);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminServiceItem | null>(null);
  const [form, setForm] = useState<ServiceFormState>(() => emptyServiceForm());
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openMenuId]);

  const loadServices = useCallback(async (signal?: AbortSignal, forceRefresh = false) => {
    const cached = forceRefresh
      ? null
      : peekAdminCache<AdminServiceListData>(ADMIN_CACHE_KEYS.SERVICES);
    if (cached) {
      setData(cached.data);
      setError(null);
      setLoading(false);
    } else if (!hasDataRef.current) {
      setLoading(true);
      setError(null);
    }

    try {
      const fresh = await fetchAdminCached<AdminServiceListData>(ADMIN_CACHE_KEYS.SERVICES, {
        signal,
        forceRefresh: true,
      });
      if (signal?.aborted) return;
      setData(fresh);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!cached && !hasDataRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load services.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadServices(controller.signal);
    return () => controller.abort();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyServiceForm());
    setSlugManuallyEdited(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminServiceItem) => {
    setEditing(item);
    setForm(formFromService(item));
    setSlugManuallyEdited(true);
    setFormError(null);
    setModalOpen(true);
  };

  const handleToggleActive = async (item: AdminServiceItem) => {
    if (togglingId) return;
    setTogglingId(item.id);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/services/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = (await res.json()) as ApiResponse<AdminServiceItem>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to update service status.");
      }
      setFeedback(`${json.data.name} is now ${json.data.isActive ? "active" : "inactive"}.`);
      invalidateAdminCache(
        ADMIN_CACHE_KEYS.SERVICES,
        ADMIN_CACHE_KEYS.STAFF,
        ADMIN_CACHE_KEYS.PACKAGES,
      );
      clearBookingCatalogCache();
      void loadServices(undefined, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update service status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);

    try {
      const payload = editing
        ? {
            name: form.name.trim(),
            icon: form.icon.trim(),
            description: form.description.trim(),
            sortOrder: Number(form.sortOrder || 0),
            isActive: form.isActive,
          }
        : {
            name: form.name.trim(),
            slug: form.slug.trim().toLowerCase(),
            icon: form.icon.trim(),
            description: form.description.trim(),
            sortOrder: Number(form.sortOrder || 0),
            isActive: form.isActive,
          };

      const url = editing
        ? `/api/admin/services/${encodeURIComponent(editing.id)}`
        : "/api/admin/services";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<AdminServiceItem>;
      if (!res.ok || !json.success) {
        const fieldMsg = !json.success && json.error.fieldErrors
          ? Object.values(json.error.fieldErrors)[0]
          : undefined;
        throw new Error(fieldMsg || (!json.success ? json.error.message : "Failed to save service."));
      }

      setModalOpen(false);
      setFeedback(editing ? `Service "${json.data.name}" updated.` : `Service "${json.data.name}" created.`);
      invalidateAdminCache(
        ADMIN_CACHE_KEYS.SERVICES,
        ADMIN_CACHE_KEYS.STAFF,
        ADMIN_CACHE_KEYS.PACKAGES,
      );
      clearBookingCatalogCache();
      void loadServices(undefined, true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save service.");
    } finally {
      setSaving(false);
    }
  };

  const counts = data?.counts ?? { total: 0, active: 0, inactive: 0 };
  const items = data?.items ?? [];
  const activePct = counts.total > 0 ? Math.round((counts.active / counts.total) * 100) : 0;
  const inactivePct = counts.total > 0 ? Math.round((counts.inactive / counts.total) * 100) : 0;

  const cardThemes = [
    {
      card: "border-blue-300/70 bg-gradient-to-br from-[#F4F7FD] via-white to-[#E9F0FC] hover:border-blue-400/90 hover:shadow-[0_16px_36px_-14px_rgba(30,64,175,0.28)]",
      panel: "bg-gradient-to-b from-[#111E38] via-[#172A4E] to-[#0F1B33]",
      iconBox: "bg-blue-400/15 ring-1 ring-blue-300/40 text-white shadow-[0_8px_20px_-6px_rgba(59,130,246,0.5)]",
      orderBadge: "border-blue-200 bg-blue-100/80 text-blue-900",
      chip: "border-blue-200/80 bg-white/85 text-blue-950",
      chipIcon: "text-blue-600",
    },
    {
      card: "border-[#D9BE79]/85 bg-gradient-to-br from-[#FDF9EE] via-[#FFFDF8] to-[#F6E9C8] hover:border-[#C59B27] hover:shadow-[0_16px_36px_-14px_rgba(181,142,36,0.34)]",
      panel: "bg-gradient-to-b from-[#19150D] via-[#2A2212] to-[#14110A]",
      iconBox: "bg-[#D4AF37]/20 ring-1 ring-[#E6C25A]/55 text-[#F6DF93] shadow-[0_8px_20px_-6px_rgba(212,175,55,0.5)]",
      orderBadge: "border-[#D4AF37]/50 bg-[#F9ECC3] text-[#6B4F0E]",
      chip: "border-[#E3CFA0] bg-white/85 text-neutral-900",
      chipIcon: "text-[#A8821D]",
    },
    {
      card: "border-purple-300/70 bg-gradient-to-br from-[#F7F4FD] via-white to-[#EFE8FC] hover:border-purple-400/90 hover:shadow-[0_16px_36px_-14px_rgba(107,33,168,0.25)]",
      panel: "bg-gradient-to-b from-[#231438] via-[#311B4F] to-[#1B0F2C]",
      iconBox: "bg-purple-400/15 ring-1 ring-purple-300/40 text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.45)]",
      orderBadge: "border-purple-200 bg-purple-100/80 text-purple-900",
      chip: "border-purple-200/80 bg-white/85 text-purple-950",
      chipIcon: "text-purple-600",
    },
    {
      card: "border-teal-300/70 bg-gradient-to-br from-[#F2FAF9] via-white to-[#E3F4F1] hover:border-teal-400/90 hover:shadow-[0_16px_36px_-14px_rgba(15,118,110,0.25)]",
      panel: "bg-gradient-to-b from-[#0E2928] via-[#133836] to-[#0B201F]",
      iconBox: "bg-teal-400/15 ring-1 ring-teal-300/40 text-white shadow-[0_8px_20px_-6px_rgba(20,184,166,0.45)]",
      orderBadge: "border-teal-200 bg-teal-100/80 text-teal-900",
      chip: "border-teal-200/80 bg-white/85 text-teal-950",
      chipIcon: "text-teal-600",
    },
    {
      card: "border-rose-300/70 bg-gradient-to-br from-[#FDF4F5] via-white to-[#FAE7EA] hover:border-rose-400/90 hover:shadow-[0_16px_36px_-14px_rgba(190,18,60,0.22)]",
      panel: "bg-gradient-to-b from-[#33131D] via-[#471A28] to-[#280E16]",
      iconBox: "bg-rose-400/15 ring-1 ring-rose-300/40 text-white shadow-[0_8px_20px_-6px_rgba(244,63,94,0.45)]",
      orderBadge: "border-rose-200 bg-rose-100/80 text-rose-900",
      chip: "border-rose-200/80 bg-white/85 text-rose-950",
      chipIcon: "text-rose-600",
    },
    {
      card: "border-amber-300/75 bg-gradient-to-br from-[#FEF8EE] via-white to-[#FBEFD9] hover:border-amber-400/90 hover:shadow-[0_16px_36px_-14px_rgba(180,83,9,0.25)]",
      panel: "bg-gradient-to-b from-[#2B1B0D] via-[#3D2712] to-[#22150A]",
      iconBox: "bg-amber-400/15 ring-1 ring-amber-300/45 text-amber-100 shadow-[0_8px_20px_-6px_rgba(245,158,11,0.45)]",
      orderBadge: "border-amber-200 bg-amber-100/80 text-amber-900",
      chip: "border-amber-200/80 bg-white/85 text-amber-950",
      chipIcon: "text-amber-600",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Luxury Command Center Header */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-r from-[#0E0E11] via-[#17151B] to-[#221C11] px-4 py-3.5 text-white shadow-[0_16px_36px_-14px_rgba(14,14,17,0.75)] sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#D4AF37]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent"
        />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-start gap-3 sm:items-center sm:gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-gradient-to-br from-[#2B2210] to-[#12100B] shadow-[0_0_24px_-4px_rgba(212,175,55,0.45)] sm:h-14 sm:w-14 sm:rounded-2xl">
              <LayoutGrid className="h-5 w-5 text-[#E8C55C] sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#FAF6EC] sm:text-3xl">
                  Service Categories
                </h1>
                <span className="hidden items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#E8C55C] sm:inline-flex">
                  <Sparkles className="h-3 w-3" />
                  Catalogue
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-stone-300 sm:mt-1 sm:text-sm">
                Create, edit, and activate or deactivate service categories for bookings, staff, and packages.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D778] via-[#D4AF37] to-[#B98D1E] px-4 py-2 text-xs font-bold text-neutral-950 shadow-[0_8px_22px_-4px_rgba(212,175,55,0.55)] transition hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-[#E8C55C] sm:w-auto sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Add Service
          </button>
        </div>
      </div>

      {/* Premium Statistics Section */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
        {/* Total Services — Dark Obsidian & Gold */}
        <div className="relative overflow-hidden rounded-xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#141317] via-[#1B1812] to-[#262013] p-3 text-white shadow-[0_12px_28px_-12px_rgba(20,16,10,0.55)] transition hover:-translate-y-0.5 sm:rounded-2xl sm:p-5">
          <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-gradient-to-br from-[#E6C25A] to-[#9E7A1D] text-neutral-950 shadow-md sm:h-14 sm:w-14 sm:rounded-2xl">
                <Layers className="h-4 w-4 sm:h-6 sm:w-6" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#E6C25A] sm:text-[11px]">
                  Total Services
                </p>
                <p className="font-display mt-0.5 text-2xl font-extrabold leading-none text-white sm:mt-1 sm:text-4xl">
                  {loading && !data ? "—" : counts.total}
                </p>
              </div>
            </div>
            <span className="hidden rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F3D778] sm:inline-flex">
              100%
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10 sm:mt-4 sm:h-1.5">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F3D778]" />
          </div>
        </div>

        {/* Active Services — Emerald & Teal */}
        <div className="relative overflow-hidden rounded-xl border border-emerald-300/80 bg-gradient-to-br from-emerald-50/95 via-white to-teal-50/90 p-3 shadow-[0_10px_26px_-12px_rgba(16,185,129,0.28)] transition hover:-translate-y-0.5 sm:rounded-2xl sm:p-5">
          <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-900 text-[#E6C25A] shadow-md ring-2 ring-emerald-200/80 sm:h-14 sm:w-14 sm:rounded-2xl">
                <ShieldCheck className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-emerald-800 sm:text-[11px]">
                  Active Services
                </p>
                <p className="font-display mt-0.5 text-2xl font-extrabold leading-none text-emerald-950 sm:mt-1 sm:text-4xl">
                  {loading && !data ? "—" : counts.active}
                </p>
              </div>
            </div>
            <span className="hidden rounded-full border border-emerald-300 bg-emerald-100/90 px-2.5 py-1 text-[11px] font-bold text-emerald-800 sm:inline-flex">
              {loading && !data ? "—" : `${activePct}% live`}
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-emerald-200/70 sm:mt-4 sm:h-1.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${activePct}%` }}
            />
          </div>
        </div>

        {/* Inactive Services — Slate & Charcoal (full-width below Total & Active on mobile) */}
        <div className="relative col-span-2 overflow-hidden rounded-xl border border-slate-300/85 bg-gradient-to-br from-slate-100/90 via-white to-zinc-100/90 p-3 shadow-[0_10px_26px_-12px_rgba(51,65,85,0.18)] transition hover:-translate-y-0.5 sm:col-span-1 sm:rounded-2xl sm:p-5">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-neutral-900 to-slate-700 text-slate-200 shadow-md ring-2 ring-slate-200 sm:h-14 sm:w-14 sm:rounded-2xl">
                <Ban className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 sm:text-[11px]">
                  Inactive Services
                </p>
                <p className="font-display mt-0.5 text-2xl font-extrabold leading-none text-slate-900 sm:mt-1 sm:text-4xl">
                  {loading && !data ? "—" : counts.inactive}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-slate-300 bg-slate-200/70 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 sm:py-1 sm:text-[11px]">
              {loading && !data ? "—" : `${inactivePct}% paused`}
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-200 sm:mt-4 sm:h-1.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-slate-500 to-neutral-700 transition-all duration-500"
              style={{ width: `${inactivePct}%` }}
            />
          </div>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          {feedback}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          {error}
        </p>
      )}

      {/* Service Catalogue Two-Column Card Grid */}
      {loading && !data ? (
        <div className="rounded-2xl border border-[#E6D9B8] bg-white py-12 text-center text-sm text-stone-500 shadow-sm">
          Loading services…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#E6D9B8] bg-white py-12 text-center text-sm text-stone-500 shadow-sm">
          No services configured yet.
        </div>
      ) : (
        <div
          ref={menuContainerRef}
          className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-2 lg:gap-5"
        >
          {items.map((s, index) => {
            const isMenuOpen = openMenuId === s.id;
            const isToggling = togglingId === s.id;
            const theme = cardThemes[index % cardThemes.length];
            const ServiceIcon = getServiceCategoryIcon(s);

            return (
              <div
                key={s.id}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-2xl border shadow-[0_10px_28px_-14px_rgba(20,16,10,0.18)] transition duration-200 hover:-translate-y-0.5 sm:flex-row",
                  theme.card,
                  !s.isActive && "opacity-75 saturate-75",
                )}
              >
                {/* Desktop Left Colored Accent Panel (unchanged on sm+) */}
                <div
                  className={cn(
                    "relative hidden shrink-0 flex-col items-center justify-center gap-2 p-3 sm:flex sm:w-24",
                    theme.panel,
                  )}
                >
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105",
                      theme.iconBox,
                    )}
                    aria-hidden="true"
                  >
                    <ServiceIcon className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/65">
                    #{s.sortOrder}
                  </span>
                </div>

                {/* Main Card Body */}
                <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5 sm:p-5">
                  {/* Top Row: Mobile Icon+Name+Status | Desktop Identity+Status/Order */}
                  <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:block">
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:hidden",
                          theme.panel,
                        )}
                        aria-hidden="true"
                      >
                        <ServiceIcon className="h-5 w-5 text-[#E8C55C]" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-base font-extrabold leading-snug tracking-tight text-neutral-950 sm:truncate sm:text-lg">
                          {s.name}
                        </h2>
                        <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-stone-600 sm:block">
                          {s.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1 sm:gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold shadow-2xs sm:px-2.5 sm:py-1 sm:text-xs",
                          s.isActive
                            ? "border-emerald-300/90 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-800"
                            : "border-stone-300 bg-stone-100 text-stone-600",
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2",
                            s.isActive ? "bg-emerald-500 ring-2 ring-emerald-200" : "bg-stone-400",
                          )}
                        />
                        {s.isActive ? "Active" : "Inactive"}
                      </span>

                      <span
                        className={cn(
                          "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px]",
                          theme.orderBadge,
                        )}
                      >
                        Order {s.sortOrder}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Description underneath icon + title */}
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-600 sm:hidden">
                    {s.description}
                  </p>

                  {/* Bottom Management & Dependencies Bar */}
                  <div className="mt-3 flex flex-col gap-2.5 border-t border-stone-200/75 pt-2.5 sm:mt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:pt-3">
                    {/* Individual Dependency Chips with Icons */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold",
                          theme.chip,
                        )}
                      >
                        <Users className={cn("h-3.5 w-3.5", theme.chipIcon)} />
                        {s.staffCount} staff
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold",
                          theme.chip,
                        )}
                      >
                        <Package className={cn("h-3.5 w-3.5", theme.chipIcon)} />
                        {s.packageCount} pkg
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold",
                          theme.chip,
                        )}
                      >
                        <CalendarCheck className={cn("h-3.5 w-3.5", theme.chipIcon)} />
                        {s.bookingCount} bookings
                      </span>
                    </div>

                    {/* Edit & Overflow Actions */}
                    <div className="flex items-center justify-end gap-2 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/80 bg-gradient-to-b from-[#FFFDF7] to-[#F7E8BE] px-3 py-1.5 text-xs font-bold text-[#5E4409] shadow-2xs transition hover:from-[#F9ECC3] hover:to-[#E9CC74] hover:text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 sm:min-h-0 sm:flex-initial"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More actions for ${s.name}`}
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          disabled={isToggling}
                          onClick={() =>
                            setOpenMenuId((current) => (current === s.id ? null : s.id))
                          }
                          className="flex h-[34px] w-9 items-center justify-center rounded-lg border border-stone-200/80 bg-white/80 text-stone-600 transition hover:border-stone-300 hover:bg-white hover:text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 sm:h-8 sm:w-8"
                        >
                          <EllipsisVertical className="h-4 w-4" strokeWidth={1.75} />
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className="absolute bottom-9 right-0 z-20 w-44 rounded-xl border border-[#E6D9B8] bg-white p-1.5 shadow-xl"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEdit(s);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-800 transition hover:bg-[#FCF7E8]"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[#A8821D]" />
                              Edit service
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={isToggling}
                              onClick={() => {
                                setOpenMenuId(null);
                                void handleToggleActive(s);
                              }}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition",
                                s.isActive
                                  ? "text-amber-700 hover:bg-amber-50"
                                  : "text-emerald-700 hover:bg-emerald-50",
                              )}
                            >
                              {s.isActive ? (
                                <Ban className="h-3.5 w-3.5" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              {isToggling
                                ? "Updating…"
                                : s.isActive
                                  ? "Deactivate service"
                                  : "Activate service"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      {!loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-stone-400" aria-hidden="true" />
            <span>
              {items.length === 0
                ? "Showing 0 of 0 categories"
                : `Showing 1 - ${items.length} of ${items.length} categories`}
            </span>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add service category"}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          {formError && (
            <p role="alert" className="rounded bg-red-100 p-2 text-xs font-medium text-red-800">
              {formError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Service Name</label>
              <input
                className="input"
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({
                    ...f,
                    name,
                    ...(!editing && !slugManuallyEdited ? { slug: suggestServiceSlug(name) } : {}),
                  }));
                }}
              />
            </div>
            <div>
              <label className="label">
                Slug {editing ? "(immutable)" : "(URL-safe identifier)"}
              </label>
              <input
                className={cn("input font-mono text-xs", editing && "bg-stone-100 text-stone-500")}
                required
                disabled={!!editing}
                readOnly={!!editing}
                placeholder="e.g. celebrity-vip-bouncers"
                value={form.slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setForm((f) => ({ ...f, slug: e.target.value }));
                }}
              />
            </div>
            <div>
              <label className="label">Icon (emoji or short symbol)</label>
              <input
                className="input"
                required
                maxLength={16}
                value={form.icon}
                onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Sort Order</label>
              <input
                type="number"
                min={0}
                max={10000}
                required
                className="input"
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="label">Description</label>
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={500}
              className="input !h-auto py-2"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Active (visible for bookings and staff/package assignment)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-o btn-sm" disabled={saving} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-sm" disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Create service"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}