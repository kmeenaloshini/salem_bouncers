"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PackagesManager from "@/portals/admin/components/staff/PackagesManager";
import {
  Avatar,
  BTN_GOLD,
  BTN_OUTLINE,
  Banner,
  CheckChip,
  Chip,
  DialogBody,
  DialogFooter,
  EmptyState,
  FOCUS,
  Field,
  FormSection,
  INPUT,
  Icon,
  PremiumDialog,
  SkeletonCards,
  StatCard,
  StatusPill,
  Switch,
  ToggleRow,
} from "@/portals/admin/components/staff/staffUi";
import type { AdminStaffItem, AdminStaffListData, PublicServiceItem } from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { inr } from "@/utils/format";

interface StaffFormState {
  displayName: string;
  code: string;
  serviceCategory: string;
  gender: "Male" | "Female" | "Other";
  heightCm: string;
  weightKg: string;
  experienceYears: string;
  specialization: string;
  languages: string;
  location: string;
  description: string;
  consultancyPriceInr: string;
  isAvailableForConsultancy: boolean;
  isActive: boolean;
  internalSalaryInr: string;
  commissionPercentOverride: string;
  serviceIds: string[];
}

function emptyForm(services: PublicServiceItem[]): StaffFormState {
  return {
    displayName: "",
    code: "",
    serviceCategory: services[0]?.name ?? "Event Security",
    gender: "Male",
    heightCm: "180",
    weightKg: "80",
    experienceYears: "3",
    specialization: "",
    languages: "Tamil, English",
    location: "Salem",
    description: "",
    consultancyPriceInr: "",
    isAvailableForConsultancy: true,
    isActive: true,
    internalSalaryInr: "",
    commissionPercentOverride: "",
    serviceIds: [],
  };
}

function isProfileIncomplete(item: AdminStaffItem): boolean {
  return (
    item.weightKg === null ||
    !item.specialization?.trim() ||
    !item.languages?.trim() ||
    !item.location?.trim()
  );
}

function formFromItem(item: AdminStaffItem): StaffFormState {
  const gender = item.gender === "Female" || item.gender === "Other" ? item.gender : "Male";
  return {
    displayName: item.displayName,
    code: item.code,
    serviceCategory: item.serviceCategory,
    gender,
    heightCm: String(item.heightCm),
    weightKg: item.weightKg !== null ? String(item.weightKg) : "",
    experienceYears: String(item.experienceYears),
    specialization: item.specialization ?? "",
    languages: item.languages ?? "",
    location: item.location ?? "",
    description: item.description ?? "",
    consultancyPriceInr: item.consultancyPriceInr !== null ? String(item.consultancyPriceInr) : "",
    isAvailableForConsultancy: item.isAvailableForConsultancy,
    isActive: item.isActive,
    internalSalaryInr: item.internalSalaryInr !== null ? String(item.internalSalaryInr) : "",
    commissionPercentOverride:
      item.commissionPercentOverride !== null ? String(item.commissionPercentOverride) : "",
    serviceIds: item.services.map((s) => s.id),
  };
}

export default function StaffAdminPage() {
  const [activeTab, setActiveTab] = useState(0);
  const [data, setData] = useState<AdminStaffListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [view, setView] = useState<"table" | "cards">("table");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStaffItem | null>(null);
  const [form, setForm] = useState<StaffFormState>(() => emptyForm([]));
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStaff = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/staff", { cache: "no-store", signal });
      const json = (await res.json()) as ApiResponse<AdminStaffListData>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to load staff profiles.");
      }
      setData(json.data);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to load staff profiles.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadStaff(controller.signal);
    return () => controller.abort();
  }, [loadStaff]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFilter === "ACTIVE" && !item.isActive) return false;
      if (activeFilter === "INACTIVE" && item.isActive) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.serviceCategory.toLowerCase().includes(q) ||
        (item.location ?? "").toLowerCase().includes(q) ||
        (item.applicationRef ?? "").toLowerCase().includes(q)
      );
    });
  }, [data, search, activeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(data?.services ?? []));
    setPhotoFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminStaffItem) => {
    setEditing(item);
    setForm(formFromItem(item));
    setPhotoFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const toggleService = (serviceId: string) => {
    setForm((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(serviceId)
        ? prev.serviceIds.filter((id) => id !== serviceId)
        : [...prev.serviceIds, serviceId],
    }));
  };

  const handleToggleActive = async (item: AdminStaffItem) => {
    setFeedback(null);
    setError(null);
    if (!item.isActive && isProfileIncomplete(item)) {
      setError(
        `Complete weight, specialization, languages, and location before activating ${item.displayName}.`,
      );
      openEdit(item);
      return;
    }
    try {
      const res = await fetch(`/api/admin/staff/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = (await res.json()) as ApiResponse<AdminStaffItem>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to update staff status.");
      }
      setFeedback(`${json.data.displayName} is now ${json.data.isActive ? "active" : "inactive"}.`);
      void loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update staff status.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setFeedback(null);

    try {
      const payload = {
        displayName: form.displayName.trim(),
        ...(form.code.trim() ? { code: form.code.trim() } : {}),
        serviceCategory: form.serviceCategory.trim(),
        gender: form.gender,
        heightCm: Number(form.heightCm),
        weightKg: Number(form.weightKg),
        experienceYears: Number(form.experienceYears),
        specialization: form.specialization.trim(),
        languages: form.languages.trim(),
        location: form.location.trim(),
        description: form.description.trim() || null,
        consultancyPriceInr: form.consultancyPriceInr.trim() ? Number(form.consultancyPriceInr) : null,
        isAvailableForConsultancy: form.isAvailableForConsultancy,
        isActive: form.isActive,
        internalSalaryInr: form.internalSalaryInr.trim() ? Number(form.internalSalaryInr) : null,
        commissionPercentOverride: form.commissionPercentOverride.trim()
          ? Number(form.commissionPercentOverride)
          : null,
        serviceIds: form.serviceIds,
      };

      const url = editing ? `/api/admin/staff/${encodeURIComponent(editing.id)}` : "/api/admin/staff";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<AdminStaffItem>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to save staff profile.");
      }

      if (photoFile) {
        const fd = new FormData();
        fd.append("photo", photoFile);
        const photoRes = await fetch(`/api/admin/staff/${encodeURIComponent(json.data.id)}/photo`, {
          method: "POST",
          body: fd,
        });
        const photoJson = (await photoRes.json()) as ApiResponse<AdminStaffItem>;
        if (!photoRes.ok || !photoJson.success) {
          throw new Error(
            !photoJson.success
              ? `Profile saved, but photo upload failed: ${photoJson.error.message}`
              : "Profile saved, but photo upload failed.",
          );
        }
      }

      setModalOpen(false);
      setFeedback(editing ? "Staff profile updated." : "Staff profile created.");
      void loadStaff();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save staff profile.");
    } finally {
      setSaving(false);
    }
  };

  const counts = data?.counts ?? { total: 0, active: 0, consultancyAvailable: 0 };
  const initialLoad = loading && !data;
  const allItems = data?.items ?? [];
  const incompleteCount = allItems.filter(isProfileIncomplete).length;
  const inactiveCount = Math.max(0, counts.total - counts.active);
  const hasFilters = Boolean(search.trim()) || activeFilter !== "ALL";
  const closeDialog = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);

  const clearFilters = () => {
    setSearch("");
    setActiveFilter("ALL");
  };

  const FILTERS: { value: "ALL" | "ACTIVE" | "INACTIVE"; label: string; count: number }[] = [
    { value: "ALL", label: "All statuses", count: counts.total },
    { value: "ACTIVE", label: "Active only", count: counts.active },
    { value: "INACTIVE", label: "Inactive only", count: inactiveCount },
  ];

  /* Shown in the table (xl+) or as cards (smaller screens, or when the cards view is chosen). */
  const tableClass = view === "table" ? "hidden xl:block" : "hidden";
  const cardsClass = view === "table" ? "xl:hidden" : "";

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
              Staff <span className="text-[#E6B325]">&amp; Packages</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D6D6D6]">
              Manage individual Consultancy bouncers and event Packages in PostgreSQL.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div role="tablist" aria-label="Staff sections" className="inline-flex rounded-xl border border-[#292929] bg-[#292929]/70 p-1">
              {["Consultancy", "Packages"].map((t, i) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === i}
                  onClick={() => setActiveTab(i)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none",
                    FOCUS,
                    activeTab === i ? "bg-[#E6B325] text-[#111111] shadow" : "text-[#D6D6D6] hover:bg-[#111111] hover:text-[#E6B325]",
                  )}
                >
                  <Icon n={i === 0 ? "users" : "package"} size={15} />
                  {t}
                </button>
              ))}
            </div>
            {activeTab === 0 && (
              <button type="button" className={BTN_GOLD} onClick={openCreate}>
                <Icon n="plus" size={16} />
                Add bouncer
              </button>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="relative h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]">
          {activeTab === 0 && loading && <span className="absolute inset-0 animate-pulse bg-[#FAF9F6]/60" />}
        </div>
      </header>

      {activeTab === 1 ? (
        <PackagesManager />
      ) : (
        <>
          {/* ── Stat cards ── */}
          <section aria-label="Staff statistics" className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
            <StatCard tone="dark" icon="users" label="Total staff" value={initialLoad ? "—" : counts.total} hint="All bouncer profiles" />
            <StatCard icon="check" label="Active" value={initialLoad ? "—" : counts.active} hint="Visible and bookable" />
            <StatCard
              icon="star"
              label="Consultancy available"
              value={initialLoad ? "—" : counts.consultancyAvailable}
              hint="Open to consultancy bookings"
            />
            <StatCard
              icon="alert"
              label="Incomplete profiles"
              value={initialLoad ? "—" : incompleteCount}
              hint="Missing weight, skills, languages or location"
            />
          </section>

          {/* ── Messages ── */}
          {(feedback || error) && (
            <div className="mt-5 space-y-3">
              {feedback && (
                <Banner kind="ok" onDismiss={() => setFeedback(null)}>
                  {feedback}
                </Banner>
              )}
              {error && <Banner kind="error">{error}</Banner>}
            </div>
          )}

          {/* ── Toolbar ── */}
          <section aria-label="Search and filters" className="mt-6 rounded-2xl border border-[#D6D6D6] bg-white p-3 shadow-sm sm:p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Icon n="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8860B]" />
                <input
                  type="search"
                  aria-label="Search staff"
                  className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] py-2.5 pl-11 pr-3 text-sm text-[#111111] placeholder:text-[#292929]/50 transition focus:border-[#E6B325] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#E6B325]/20"
                  placeholder="Search name, code, category, location..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <div role="group" aria-label="Layout" className="hidden rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] p-1 xl:inline-flex">
                  {(
                    [
                      ["table", "list", "Table"],
                      ["cards", "grid", "Cards"],
                    ] as const
                  ).map(([v, icon, label]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                        FOCUS,
                        view === v ? "bg-[#111111] text-[#E6B325] shadow" : "text-[#292929] hover:text-[#B8860B]",
                      )}
                    >
                      <Icon n={icon} size={14} />
                      {label}
                    </button>
                  ))}
                </div>
                {hasFilters && (
                  <button type="button" className={BTN_OUTLINE} onClick={clearFilters}>
                    <Icon n="close" size={14} />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div role="group" aria-label="Filter by status" className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
              {FILTERS.map((f) => {
                const active = activeFilter === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(f.value)}
                    className={cn(
                      "inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95",
                      FOCUS,
                      active
                        ? "border-[#111111] bg-[#111111] text-[#E6B325] shadow-md"
                        : "border-[#D6D6D6] bg-white text-[#292929] hover:border-[#B8860B] hover:text-[#B8860B]",
                    )}
                  >
                    {f.label}
                    {!initialLoad && (
                      <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold", active ? "bg-[#E6B325] text-[#111111]" : "bg-[#D6D6D6] text-[#292929]")}>
                        {f.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── List ── */}
          <div className="mt-5">
            {initialLoad ? (
              <SkeletonCards />
            ) : filteredItems.length === 0 ? (
              <EmptyState
                icon="users"
                title="No staff profiles match the current filters."
                hint={hasFilters ? "Try a different keyword or status." : "Add your first bouncer to get started."}
              >
                {hasFilters ? (
                  <button type="button" className={cn(BTN_GOLD, "mt-4")} onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <button type="button" className={cn(BTN_GOLD, "mt-4")} onClick={openCreate}>
                    <Icon n="plus" size={16} />
                    Add bouncer
                  </button>
                )}
              </EmptyState>
            ) : (
              <>
                <p className="mb-3 text-sm text-[#292929]">
                  Showing <strong className="text-[#111111]">{filteredItems.length}</strong> of{" "}
                  <strong className="text-[#111111]">{allItems.length}</strong> profiles
                </p>

                {/* Table */}
                <div className={cn("overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm", tableClass)}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="bg-[#111111]">
                          {["Staff", "Category & Services", "Physical & Exp", "Public / Private Pay", "Bookings", "Active", ""].map((h, i) => (
                            <th key={i} scope="col" className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#E6B325]">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredItems.map((s) => (
                          <tr
                            key={s.id}
                            className="border-b border-[#D6D6D6]/70 transition last:border-0 odd:bg-white even:bg-[#FAF9F6]/60 hover:bg-[#E6B325]/10"
                          >
                            <td className={cn("px-4 py-3.5", !s.isActive && "opacity-70")}>
                              <div className="flex items-center gap-3">
                                <Avatar name={s.displayName} photoUrl={s.photoUrl} />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="font-semibold text-[#111111]">{s.displayName}</p>
                                    {s.applicationId && (
                                      <Chip tone="gold">From Hire{s.applicationRef ? ` · ${s.applicationRef}` : ""}</Chip>
                                    )}
                                    {isProfileIncomplete(s) && <Chip icon="alert">Incomplete</Chip>}
                                  </div>
                                  <p className="mt-0.5 text-xs text-[#292929]/70">
                                    <span className="rounded bg-[#292929] px-1.5 py-0.5 font-mono text-[10px] text-[#E6B325]">{s.code}</span>{" "}
                                    · {s.location ?? "Location not set"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className={cn("max-w-[16rem] px-4 py-3.5", !s.isActive && "opacity-70")}>
                              <p className="font-semibold">{s.serviceCategory}</p>
                              <p className="truncate text-xs text-[#292929]/70">
                                {s.services.length > 0
                                  ? s.services.map((sv) => sv.name).join(", ")
                                  : (s.specialization ?? "Specialization not set")}
                              </p>
                            </td>
                            <td className={cn("whitespace-nowrap px-4 py-3.5 text-xs", !s.isActive && "opacity-70")}>
                              <p>
                                {s.heightCm} cm / {s.weightKg !== null ? `${s.weightKg} kg` : "Weight not set"} · {s.gender}
                              </p>
                              <p className="text-[#292929]/70">{s.experienceYears} yrs exp</p>
                            </td>
                            <td className={cn("whitespace-nowrap px-4 py-3.5 text-xs", !s.isActive && "opacity-70")}>
                              <p className="font-bold text-[#111111]">
                                Public: {s.consultancyPriceInr ? inr(s.consultancyPriceInr) : "Not set"}
                              </p>
                              <p className="text-[#292929]/70">
                                Internal: {s.internalSalaryInr !== null ? inr(s.internalSalaryInr) : "—"}
                                {s.commissionPercentOverride !== null ? ` · ${s.commissionPercentOverride}%` : ""}
                              </p>
                            </td>
                            <td className={cn("px-4 py-3.5 text-xs", !s.isActive && "opacity-70")}>
                              <p className="font-semibold">{s.bookingCount} bookings</p>
                              {s.recentBookingReferences.length > 0 && (
                                <p className="text-[#292929]/70">{s.recentBookingReferences.slice(0, 2).join(", ")}</p>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={s.isActive}
                                  label={`Active status for ${s.displayName}`}
                                  onChange={() => void handleToggleActive(s)}
                                />
                                <StatusPill active={s.isActive} />
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button type="button" className={BTN_OUTLINE} onClick={() => openEdit(s)}>
                                <Icon n="edit" size={14} />
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Cards */}
                <div className={cn("grid gap-4 min-[640px]:grid-cols-2 xl:grid-cols-3", cardsClass)}>
                  {filteredItems.map((s) => (
                    <article
                      key={s.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#B8860B] hover:shadow-lg hover:shadow-[#B8860B]/15"
                    >
                      <div className="relative overflow-hidden bg-[#111111] p-4 text-[#FAF9F6]">
                        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full border border-[#E6B325]/25" />
                        <div className="relative flex items-start gap-3">
                          <Avatar name={s.displayName} photoUrl={s.photoUrl} size="lg" />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate !text-lg text-[#FAF9F6]">{s.displayName}</h3>
                            <p className="mt-0.5 font-mono text-[11px] text-[#E6B325]">{s.code}</p>
                            <p className="mt-1 flex items-center gap-1 text-xs text-[#D6D6D6]">
                              <Icon n="pin" size={12} className="text-[#E6B325]" />
                              <span className="truncate">{s.location ?? "Location not set"}</span>
                            </p>
                          </div>
                          <StatusPill active={s.isActive} />
                        </div>
                        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
                      </div>

                      <div className={cn("flex flex-1 flex-col gap-3 p-4", !s.isActive && "opacity-80")}>
                        <div className="flex flex-wrap gap-1.5">
                          {s.applicationId && <Chip tone="gold">From Hire{s.applicationRef ? ` · ${s.applicationRef}` : ""}</Chip>}
                          {isProfileIncomplete(s) && <Chip icon="alert">Incomplete</Chip>}
                          {s.isAvailableForConsultancy && <Chip tone="dark" icon="star">Consultancy</Chip>}
                        </div>

                        <div>
                          <p className="font-semibold text-[#111111]">{s.serviceCategory}</p>
                          <p className="text-xs text-[#292929]/70">
                            {s.services.length > 0
                              ? s.services.map((sv) => sv.name).join(", ")
                              : (s.specialization ?? "Specialization not set")}
                          </p>
                        </div>

                        <dl className="grid grid-cols-3 gap-2 text-center">
                          {[
                            ["Height", `${s.heightCm} cm`],
                            ["Weight", s.weightKg !== null ? `${s.weightKg} kg` : "Not set"],
                            ["Exp", `${s.experienceYears} yrs`],
                          ].map(([k, v]) => (
                            <div key={k} className="rounded-xl border border-[#D6D6D6] bg-[#FAF9F6] px-1 py-2">
                              <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#292929]/60">{k}</dt>
                              <dd className="mt-0.5 text-xs font-bold text-[#111111]">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        <p className="text-xs text-[#292929]/70">{s.gender}</p>

                        <div className="rounded-xl border border-[#B8860B]/40 bg-[#E6B325]/10 p-3 text-xs">
                          <p className="flex items-center justify-between gap-2 font-bold text-[#111111]">
                            <span>Public: {s.consultancyPriceInr ? inr(s.consultancyPriceInr) : "Not set"}</span>
                          </p>
                          <p className="mt-0.5 text-[#292929]/80">
                            Internal: {s.internalSalaryInr !== null ? inr(s.internalSalaryInr) : "—"}
                            {s.commissionPercentOverride !== null ? ` · ${s.commissionPercentOverride}%` : ""}
                          </p>
                        </div>

                        <div className="text-xs">
                          <p className="font-semibold">{s.bookingCount} bookings</p>
                          {s.recentBookingReferences.length > 0 && (
                            <p className="text-[#292929]/70">{s.recentBookingReferences.slice(0, 2).join(", ")}</p>
                          )}
                        </div>

                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#D6D6D6] pt-3">
                          <label className="flex items-center gap-2 text-xs font-semibold text-[#292929]">
                            <Switch
                              checked={s.isActive}
                              label={`Active status for ${s.displayName}`}
                              onChange={() => void handleToggleActive(s)}
                            />
                            {s.isActive ? "Active" : "Inactive"}
                          </label>
                          <button type="button" className={BTN_OUTLINE} onClick={() => openEdit(s)}>
                            <Icon n="edit" size={14} />
                            Edit
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* ── Add / Edit dialog ── */}
          <PremiumDialog
            open={modalOpen}
            onClose={closeDialog}
            title={editing ? `Edit ${editing.displayName}` : "Add staff profile"}
            subtitle={editing ? `Staff code ${editing.code}` : "Create a new consultancy bouncer profile"}
          >
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col text-sm">
              <DialogBody>
                {formError && <Banner kind="error">{formError}</Banner>}

                <FormSection icon="user" title="Identity" hint="Who this bouncer is and how they are listed.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Full / Display Name">
                      <input
                        className={INPUT}
                        required
                        value={form.displayName}
                        onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                      />
                    </Field>
                    <Field label="Staff Code (auto if blank)">
                      <input
                        className={INPUT}
                        placeholder="e.g. SB-ARJUN-01"
                        value={form.code}
                        onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                      />
                    </Field>
                    <Field label="Primary Service Category">
                      <input
                        className={INPUT}
                        required
                        value={form.serviceCategory}
                        onChange={(e) => setForm((f) => ({ ...f, serviceCategory: e.target.value }))}
                      />
                    </Field>
                    <Field label="Gender">
                      <select
                        className={INPUT}
                        value={form.gender}
                        onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as "Male" | "Female" | "Other" }))}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </Field>
                  </div>
                </FormSection>

                <FormSection icon="briefcase" title="Physical & experience">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Height (cm)">
                      <input
                        type="number"
                        min={120}
                        max={240}
                        required
                        className={INPUT}
                        value={form.heightCm}
                        onChange={(e) => setForm((f) => ({ ...f, heightCm: e.target.value }))}
                      />
                    </Field>
                    <Field label="Weight (kg)">
                      <input
                        type="number"
                        min={35}
                        max={200}
                        required
                        className={INPUT}
                        value={form.weightKg}
                        onChange={(e) => setForm((f) => ({ ...f, weightKg: e.target.value }))}
                      />
                    </Field>
                    <Field label="Experience (years)">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        required
                        className={INPUT}
                        value={form.experienceYears}
                        onChange={(e) => setForm((f) => ({ ...f, experienceYears: e.target.value }))}
                      />
                    </Field>
                  </div>
                </FormSection>

                <FormSection icon="pin" title="Profile" hint="Shown on the public consultancy profile.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Location">
                      <input
                        className={INPUT}
                        required
                        value={form.location}
                        onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                      />
                    </Field>
                    <Field label="Specialization">
                      <input
                        className={INPUT}
                        required
                        value={form.specialization}
                        onChange={(e) => setForm((f) => ({ ...f, specialization: e.target.value }))}
                      />
                    </Field>
                    <Field label="Languages">
                      <input
                        className={INPUT}
                        required
                        value={form.languages}
                        onChange={(e) => setForm((f) => ({ ...f, languages: e.target.value }))}
                      />
                    </Field>
                    <Field label="Profile Photo (JPEG/PNG/WebP, max 2 MB)">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className={cn(
                          INPUT,
                          "cursor-pointer !py-1.5 text-xs file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#111111] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#E6B325] hover:file:bg-[#292929]",
                        )}
                        onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                      />
                    </Field>
                  </div>
                  <Field label="Public Profile Description" className="mt-3">
                    <textarea
                      rows={2}
                      className={cn(INPUT, "!h-auto")}
                      placeholder="Brief bio or public profile summary"
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    />
                  </Field>
                </FormSection>

                <FormSection icon="rupee" title="Pricing" hint="Public price is shown to customers. Private fields are for admins only.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Public Consultancy Price (INR)" className="sm:col-span-2">
                      <input
                        type="number"
                        min={1}
                        className={INPUT}
                        placeholder="Optional"
                        value={form.consultancyPriceInr}
                        onChange={(e) => setForm((f) => ({ ...f, consultancyPriceInr: e.target.value }))}
                      />
                    </Field>
                    <Field label="Private Internal Salary (INR)">
                      <input
                        type="number"
                        min={0}
                        className={INPUT}
                        placeholder="Admin only"
                        value={form.internalSalaryInr}
                        onChange={(e) => setForm((f) => ({ ...f, internalSalaryInr: e.target.value }))}
                      />
                    </Field>
                    <Field label="Private Commission Override (%)">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        className={INPUT}
                        placeholder="Admin only"
                        value={form.commissionPercentOverride}
                        onChange={(e) => setForm((f) => ({ ...f, commissionPercentOverride: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-[#B8860B]">
                    <Icon n="lock" size={12} />
                    Salary and commission are private and never shown publicly.
                  </p>
                </FormSection>

                {(data?.services ?? []).length > 0 && (
                  <FormSection icon="layers" title="Applicable Services">
                    <div className="grid gap-2 min-[480px]:grid-cols-2">
                      {(data?.services ?? []).map((svc) => (
                        <CheckChip key={svc.id} checked={form.serviceIds.includes(svc.id)} onChange={() => toggleService(svc.id)}>
                          {svc.name}
                        </CheckChip>
                      ))}
                    </div>
                  </FormSection>
                )}

                <FormSection icon="shield" title="Visibility">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ToggleRow
                      checked={form.isActive}
                      onChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
                      title="Active profile"
                      hint="Inactive profiles are hidden from customers."
                    />
                    <ToggleRow
                      checked={form.isAvailableForConsultancy}
                      onChange={(v) => setForm((f) => ({ ...f, isAvailableForConsultancy: v }))}
                      title="Available for Consultancy bookings"
                    />
                  </div>
                </FormSection>
              </DialogBody>

              <DialogFooter>
                <button type="button" className={BTN_OUTLINE} disabled={saving} onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={BTN_GOLD} disabled={saving}>
                  {saving ? "Saving…" : "Save profile"}
                </button>
              </DialogFooter>
            </form>
          </PremiumDialog>
        </>
      )}
    </div>
  );
}