"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminPackageItem, AdminPackageListData } from "@/types/booking-api";
import type { ApiResponse } from "@/types/enquiry-api";
import { cn } from "@/utils/cn";
import { inr } from "@/utils/format";
import {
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
  StatusPill,
  Switch,
  ToggleRow,
} from "./staffUi";

interface PackageFormState {
  name: string;
  code: string;
  description: string;
  priceInr: string;
  includedStaffCount: string;
  durationLabel: string;
  conditions: string;
  sortOrder: string;
  isActive: boolean;
  serviceIds: string[];
  staffIds: string[];
}

function emptyPackageForm(): PackageFormState {
  return {
    name: "",
    code: "",
    description: "",
    priceInr: "",
    includedStaffCount: "2",
    durationLabel: "6 hours",
    conditions: "",
    sortOrder: "0",
    isActive: true,
    serviceIds: [],
    staffIds: [],
  };
}

function formFromPackage(pkg: AdminPackageItem): PackageFormState {
  return {
    name: pkg.name,
    code: pkg.code,
    description: pkg.description,
    priceInr: String(pkg.priceInr),
    includedStaffCount: String(pkg.includedStaffCount),
    durationLabel: pkg.durationLabel,
    conditions: pkg.conditions ?? "",
    sortOrder: String(pkg.sortOrder),
    isActive: pkg.isActive,
    serviceIds: pkg.includedServices.map((s) => s.id),
    staffIds: pkg.includedStaff.map((st) => st.id),
  };
}

function suggestPackageCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export default function PackagesManager({
  onDataLoaded,
}: {
  onDataLoaded?: (data: AdminPackageListData) => void;
}) {
  const [data, setData] = useState<AdminPackageListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPackageItem | null>(null);
  const [form, setForm] = useState<PackageFormState>(() => emptyPackageForm());
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadPackages = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/packages", { cache: "no-store", signal });
        const json = (await res.json()) as ApiResponse<AdminPackageListData>;
        if (!res.ok || !json.success) {
          throw new Error(!json.success ? json.error.message : "Failed to load packages.");
        }
        setData(json.data);
        onDataLoaded?.(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load packages.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [onDataLoaded],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPackages(controller.signal);
    return () => controller.abort();
  }, [loadPackages]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyPackageForm());
    setCodeManuallyEdited(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (pkg: AdminPackageItem) => {
    setEditing(pkg);
    setForm(formFromPackage(pkg));
    setCodeManuallyEdited(true);
    setFormError(null);
    setModalOpen(true);
  };

  const parsedStaffCount = Number.parseInt(form.includedStaffCount, 10);
  const configuredStaffCount =
    Number.isFinite(parsedStaffCount) && parsedStaffCount >= 1 ? parsedStaffCount : 1;

  const toggleId = (field: "serviceIds" | "staffIds", id: string) => {
    if (field === "staffIds" && !form.staffIds.includes(id) && form.staffIds.length >= configuredStaffCount) {
      setFormError(
        `You can select at most ${configuredStaffCount} bouncer(s) to match Included Staff Count.`,
      );
      return;
    }
    setFormError(null);
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(id)
        ? prev[field].filter((item) => item !== id)
        : [...prev[field], id],
    }));
  };

  const handleToggleActive = async (pkg: AdminPackageItem) => {
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/packages/${encodeURIComponent(pkg.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !pkg.isActive }),
      });
      const json = (await res.json()) as ApiResponse<AdminPackageItem>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to update package status.");
      }
      setFeedback(`${json.data.name} is now ${json.data.isActive ? "active" : "inactive"}.`);
      void loadPackages();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update package status.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);

    if (form.isActive && form.staffIds.length !== configuredStaffCount) {
      setFormError(
        `Select exactly ${configuredStaffCount} bouncer(s) to match Included Staff Count before publishing (currently ${form.staffIds.length} selected).`,
      );
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        code: (form.code.trim() || suggestPackageCode(form.name)).toUpperCase(),
        description: form.description.trim(),
        priceInr: Number(form.priceInr),
        includedStaffCount: Number(form.includedStaffCount),
        durationLabel: form.durationLabel.trim(),
        conditions: form.conditions.trim() || null,
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
        serviceIds: form.serviceIds,
        staffIds: form.staffIds,
      };

      const url = editing
        ? `/api/admin/packages/${encodeURIComponent(editing.id)}`
        : "/api/admin/packages";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<AdminPackageItem>;
      if (!res.ok || !json.success) {
        throw new Error(!json.success ? json.error.message : "Failed to save package.");
      }

      setModalOpen(false);
      setFeedback(editing ? "Package updated." : "Package created.");
      void loadPackages();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save package.");
    } finally {
      setSaving(false);
    }
  };

  const items = data?.items ?? [];
  const closeDialog = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);

  return (
    <div className="space-y-5">
      {(feedback || error) && (
        <div className="space-y-3">
          {feedback && (
            <Banner kind="ok" onDismiss={() => setFeedback(null)}>
              {feedback}
            </Banner>
          )}
          {error && <Banner kind="error">{error}</Banner>}
        </div>
      )}

      {/* Section header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-sm sm:p-5">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#111111] text-[#E6B325]">
              <Icon n="package" size={20} />
            </span>
            <div>
              <h3 className="!text-xl text-[#111111]">
                Packages{" "}
                <span className="text-[#B8860B]">
                  ({data?.counts.active ?? 0} active / {data?.counts.total ?? 0} total)
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-[#292929]/70">
                Active packages created here appear in the customer booking form when Package is selected.
              </p>
            </div>
          </div>
          <button type="button" className={BTN_GOLD} onClick={openCreate}>
            <Icon n="plus" size={16} />
            Add package
          </button>
        </div>
      </section>

      {/* Package list */}
      {loading && !data ? (
        <SkeletonCards count={3} />
      ) : items.length === 0 ? (
        <EmptyState icon="package" title="No packages configured yet." hint="Create a package to offer it in the customer booking form.">
          <button type="button" className={cn(BTN_GOLD, "mt-4")} onClick={openCreate}>
            <Icon n="plus" size={16} />
            Add package
          </button>
        </EmptyState>
      ) : (
        <div className="grid gap-4 min-[720px]:grid-cols-2 2xl:grid-cols-3">
          {items.map((pkg) => (
            <article
              key={pkg.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#B8860B] hover:shadow-lg hover:shadow-[#B8860B]/15"
            >
              <div className="relative overflow-hidden bg-[#111111] p-4 text-[#FAF9F6]">
                <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full border border-[#E6B325]/25" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="truncate text-base font-bold text-[#FAF9F6]">{pkg.name}</h4>
                    <p className="mt-0.5 font-mono text-[11px] text-[#E6B325]">({pkg.code})</p>
                  </div>
                  <StatusPill active={pkg.isActive} />
                </div>
                <p className="relative mt-3 font-display text-3xl leading-none text-[#E6B325]">{inr(pkg.priceInr)}</p>
                <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-[#B8860B] via-[#E6B325] to-[#B8860B]" />
              </div>

              <div className={cn("flex flex-1 flex-col gap-3 p-4 text-xs", !pkg.isActive && "opacity-80")}>
                <p className="text-sm text-[#292929]">{pkg.description}</p>

                <div className="flex flex-wrap gap-1.5">
                  <Chip tone="dark" icon="users">Staff count: {pkg.includedStaffCount}</Chip>
                  <Chip icon="clock">Duration: {pkg.durationLabel}</Chip>
                  <Chip tone="gold" icon="tag">Bookings: {pkg.bookingCount}</Chip>
                </div>

                <div className="space-y-1.5 text-[#292929]/80">
                  <p>
                    <span className="font-semibold text-[#111111]">Services:</span>{" "}
                    {pkg.includedServices.map((s) => s.name).join(", ") || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-[#111111]">Included staff:</span>{" "}
                    {pkg.includedStaff.length > 0
                      ? pkg.includedStaff.map((st) => st.displayName).join(", ")
                      : "Assigned on confirmation"}
                  </p>
                  {pkg.conditions && (
                    <p className="rounded-lg border border-[#D6D6D6] bg-[#FAF9F6] p-2">
                      <span className="font-semibold text-[#111111]">Conditions:</span> {pkg.conditions}
                    </p>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#D6D6D6] pt-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#292929]">
                    <Switch
                      checked={pkg.isActive}
                      label={`Active status for ${pkg.name}`}
                      onChange={() => void handleToggleActive(pkg)}
                    />
                    Active
                  </label>
                  <button type="button" className={BTN_OUTLINE} onClick={() => openEdit(pkg)}>
                    <Icon n="edit" size={14} />
                    Edit
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <PremiumDialog
        open={modalOpen}
        onClose={closeDialog}
        title={editing ? `Edit ${editing.name}` : "Create package"}
        subtitle={editing ? `Package code ${editing.code}` : "Bundle services and bouncers into a bookable package"}
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col text-sm">
          <DialogBody>
            {formError && <Banner kind="error">{formError}</Banner>}

            <FormSection icon="package" title="Package details">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Package Name">
                  <input
                    className={INPUT}
                    required
                    value={form.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((f) => ({
                        ...f,
                        name: nextName,
                        code: !codeManuallyEdited ? suggestPackageCode(nextName) : f.code,
                      }));
                    }}
                  />
                </Field>
                <Field label="Package Code">
                  <input
                    className={INPUT}
                    required
                    placeholder="e.g. PKG-EVENT-6H"
                    value={form.code}
                    onChange={(e) => {
                      setCodeManuallyEdited(true);
                      setForm((f) => ({ ...f, code: e.target.value }));
                    }}
                  />
                </Field>
                <Field label="Price (INR)">
                  <input
                    type="number"
                    min={1}
                    required
                    className={INPUT}
                    value={form.priceInr}
                    onChange={(e) => setForm((f) => ({ ...f, priceInr: e.target.value }))}
                  />
                </Field>
                <Field label="Included Staff Count">
                  <input
                    type="number"
                    min={1}
                    required
                    className={INPUT}
                    value={form.includedStaffCount}
                    onChange={(e) => setForm((f) => ({ ...f, includedStaffCount: e.target.value }))}
                  />
                </Field>
                <Field label="Duration">
                  <input
                    className={INPUT}
                    required
                    value={form.durationLabel}
                    onChange={(e) => setForm((f) => ({ ...f, durationLabel: e.target.value }))}
                  />
                </Field>
                <Field label="Sort Order">
                  <input
                    type="number"
                    min={0}
                    className={INPUT}
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Description" className="mt-3">
                <textarea
                  rows={2}
                  required
                  className={cn(INPUT, "!h-auto")}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </Field>
              <Field label="Package Conditions" className="mt-3">
                <textarea
                  rows={2}
                  className={cn(INPUT, "!h-auto")}
                  placeholder="Advance payment, travel, shift hours, etc."
                  value={form.conditions}
                  onChange={(e) => setForm((f) => ({ ...f, conditions: e.target.value }))}
                />
              </Field>
            </FormSection>

            <FormSection icon="layers" title="Included Services (select at least 1)">
              <div className="grid gap-2 min-[480px]:grid-cols-2">
                {(data?.services ?? []).map((svc) => (
                  <CheckChip key={svc.id} checked={form.serviceIds.includes(svc.id)} onChange={() => toggleId("serviceIds", svc.id)}>
                    {svc.name}
                  </CheckChip>
                ))}
              </div>
            </FormSection>

            <FormSection
              icon="users"
              title={`Included Active Staff Profiles (${form.staffIds.length} / ${configuredStaffCount} selected)`}
              hint={`Select exactly ${configuredStaffCount} bouncer(s) before publishing (Active). Inactive drafts can be saved incomplete.`}
            >
              <div className="grid max-h-48 gap-2 overflow-y-auto min-[480px]:grid-cols-2">
                {(data?.staffOptions ?? []).map((st) => {
                  const isChecked = form.staffIds.includes(st.id);
                  const atLimit = !isChecked && form.staffIds.length >= configuredStaffCount;
                  return (
                    <CheckChip key={st.id} checked={isChecked} disabled={atLimit} onChange={() => toggleId("staffIds", st.id)}>
                      {st.displayName} ({st.code})
                    </CheckChip>
                  );
                })}
              </div>
            </FormSection>

            <ToggleRow
              checked={form.isActive}
              onChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
              title="Active package (visible to customers)"
            />
          </DialogBody>

          <DialogFooter>
            <button type="button" className={BTN_OUTLINE} disabled={saving} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={BTN_GOLD} disabled={saving}>
              {saving ? "Saving…" : "Save package"}
            </button>
          </DialogFooter>
        </form>
      </PremiumDialog>
    </div>
  );
}