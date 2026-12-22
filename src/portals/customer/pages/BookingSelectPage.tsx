"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import PackageAvatar from "@/components/shared/PackageAvatar";
import { useBookingDraft } from "@/context/BookingDraftContext";
import { BOOKING_DURATION_OPTIONS } from "@/lib/booking-constants";
import { fetchBookingCatalog, peekBookingCatalogCache } from "@/lib/api/booking-client";
import {
  filterEligibleConsultancyStaff,
  filterEligiblePackages,
} from "@/lib/booking-catalog-filter";
import type { BookingCatalogData, PublicStaffItem } from "@/types/booking-api";
import { inr } from "@/utils/format";

export default function BookingSelectPage() {
  const router = useRouter();
  const {
    draft,
    hydrated,
    updateDraft,
    toggleSelectedStaffId,
    togglePackage,
    updatePackageQty,
  } = useBookingDraft();

  const [catalog, setCatalog] = useState<BookingCatalogData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);

  const parsedStaffCount = Number.parseInt(draft.staffCount, 10);
  const requestedStaffCount =
    Number.isFinite(parsedStaffCount) && parsedStaffCount >= 1 ? parsedStaffCount : 1;

  const hasSelectedServices = draft.selectedServices.length > 0;
  const selectedServicesKey = useMemo(
    () => [...draft.selectedServices].sort().join(","),
    [draft.selectedServices],
  );
  const effectiveDuration = draft.duration.trim() || BOOKING_DURATION_OPTIONS[0];
  const hasEventInterval = Boolean(draft.eventDate.trim() && draft.startTime.trim());

  const loadCatalog = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSelectedServices) {
        setCatalog(null);
        setError(null);
        setLoading(false);
        return;
      }
      const filters = {
        mode: draft.bookingModel,
        serviceSlugs: draft.selectedServices,
        ...(hasEventInterval
          ? {
              eventDate: draft.eventDate.trim(),
              endDate: effectiveDuration === "Multiple days" ? draft.endDate.trim() : undefined,
              startTime: draft.startTime.trim(),
              duration: effectiveDuration,
            }
          : {}),
      };
      const cached = peekBookingCatalogCache(filters);
      if (cached) {
        setCatalog(cached.data);
        setError(null);
        setLoading(false);
        if (!cached.isStale) return;
      } else {
        setLoading(true);
        setCatalog(null);
        setError(null);
      }

      try {
        const data = await fetchBookingCatalog(signal, filters, {
          forceRefresh: Boolean(cached?.isStale),
        });
        if (signal?.aborted) return;
        setCatalog(data);
        setError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cached) {
          setCatalog(null);
          setError(
            err instanceof Error ? err.message : "Could not load available bouncers and packages.",
          );
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSelectedServices, selectedServicesKey, draft.bookingModel, hasEventInterval, draft.eventDate, draft.endDate, draft.startTime, effectiveDuration],
  );

  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    void loadCatalog(controller.signal);
    return () => controller.abort();
  }, [hydrated, loadCatalog]);

  const selectedServicesInfo = useMemo(() => {
    if (!catalog) return [];
    const selected = new Set(draft.selectedServices);
    return catalog.services.filter((s) => selected.has(s.slug));
  }, [catalog, draft.selectedServices]);

  const eligibleStaff = useMemo(
    () =>
      catalog
        ? filterEligibleConsultancyStaff(catalog.staff, draft.selectedServices)
        : [],
    [catalog, draft.selectedServices],
  );

  const eligiblePackages = useMemo(
    () =>
      catalog
        ? filterEligiblePackages(catalog.packages, draft.selectedServices)
        : [],
    [catalog, draft.selectedServices],
  );

  const selectedStaffSet = useMemo(
    () => new Set(draft.selectedStaffIds),
    [draft.selectedStaffIds],
  );

  const selectedPackageCount = useMemo(
    () =>
      eligiblePackages.filter((pkg) => pkg.id in draft.packageQuantities).length,
    [eligiblePackages, draft.packageQuantities],
  );

  const handleToggleStaff = (st: PublicStaffItem) => {
    setSelectionNotice(null);
    const alreadySelected = selectedStaffSet.has(st.id);
    if (!alreadySelected && draft.selectedStaffIds.length >= requestedStaffCount) {
      setSelectionNotice(
        `You can select up to ${requestedStaffCount} bouncer${requestedStaffCount === 1 ? "" : "s"} matching your requested staff count. Deselect one or increase "Number of staff required" on Book Now.`,
      );
      return;
    }
    toggleSelectedStaffId(st.id);
  };

  const handleContinue = () => {
    setSelectionNotice(null);
    if (!hasSelectedServices) {
      setSelectionNotice("Select at least one service on Book Now first.");
      return;
    }
    if (draft.bookingModel === "PACKAGE" && selectedPackageCount === 0) {
      setSelectionNotice(
        "Select at least one package, or switch to Consultancy before continuing.",
      );
      return;
    }
    router.push("/customer/booking");
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#111111] p-5 text-[#FAF9F6] shadow-md sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#E6B325]">
              Booking Selection
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              Select Bouncers &amp; Packages
            </h1>
            <p className="mt-1 text-xs text-stone-300">
              Showing only active options matching your current booking services and schedule.
            </p>
          </div>
          <Link
            href="/customer/booking"
            className="rounded-xl border border-[#E6B325]/60 px-4 py-2 text-xs font-bold text-[#E6B325] transition hover:bg-[#E6B325] hover:text-[#111111]"
          >
            ← Back to Book Now
          </Link>
        </div>

        {/* Current Booking Summary */}
        <div className="grid gap-4 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-5">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-stone-500">
              Selected Services
            </h2>
            {!hasSelectedServices ? (
              <p className="mt-1.5 text-sm font-medium text-amber-800">
                No services selected yet.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(selectedServicesInfo.length > 0
                  ? selectedServicesInfo.map((s) => `${s.icon} ${s.name}`)
                  : draft.selectedServices
                ).map((label) => (
                  <span
                    key={label}
                    className="rounded-full border border-[#B8860B]/40 bg-[#FFF4D3] px-3 py-1 text-xs font-semibold text-[#111111]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-stone-500">
              Event Schedule &amp; Staff Count
            </h2>
            {hasEventInterval ? (
              <p className="mt-1.5 text-sm text-[#171717]">
                <span className="font-semibold">{draft.eventDate}</span>
                {draft.duration === "Multiple days" && draft.endDate
                  ? ` to ${draft.endDate}`
                  : ""}{" "}
                · {draft.startTime} · {draft.duration} ·{" "}
                <span className="font-semibold">
                  {requestedStaffCount} staff requested
                </span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-amber-800">
                Event date and time are not set yet. Availability for a specific slot cannot be
                verified until you enter date, start time, and duration on Book Now.
              </p>
            )}
          </div>
        </div>

        {/* Service Gate */}
        {!hasSelectedServices ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center">
            <h2 className="text-lg font-bold text-[#111111]">Select Services First</h2>
            <p className="mt-1 text-sm text-stone-700">
              Please choose at least one service on the Book Now page before selecting Consultancy
              bouncers or Packages.
            </p>
            <Link
              href="/customer/booking"
              className="mt-4 inline-flex rounded-xl bg-[#111111] px-5 py-2.5 text-xs font-bold text-[#E6B325] transition hover:bg-neutral-800"
            >
              Go to Book Now
            </Link>
          </div>
        ) : (
          <>
            {/* Booking Model Switch */}
            <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-stone-500">
                    Booking Mode
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-600">
                    Choose individual Consultancy staff or a Service Package.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["CONSULTANCY", "Consultancy (Individual Staff)"],
                      ["PACKAGE", "Package"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setSelectionNotice(null);
                        updateDraft({ bookingModel: value });
                      }}
                      className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                        draft.bookingModel === value
                          ? "border-[#B8860B] bg-[#F5C447] text-[#111111]"
                          : "border-[#D8D8D8] bg-white text-[#292929] hover:border-[#B8860B]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {selectionNotice && (
              <p
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
              >
                {selectionNotice}
              </p>
            )}

            {loading ? (
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-10 text-center text-sm text-stone-500">
                {draft.bookingModel === "CONSULTANCY"
                  ? "Loading eligible bouncers…"
                  : "Loading eligible packages…"}
              </div>
            ) : error ? (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
              >
                <p className="text-sm font-semibold text-red-800">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadCatalog()}
                  className="mt-3 rounded-lg bg-[#111111] px-4 py-2 text-xs font-bold text-[#E6B325]"
                >
                  Retry
                </button>
              </div>
            ) : draft.bookingModel === "CONSULTANCY" ? (
              <section className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#111111]">
                      Available Consultancy Bouncers
                    </h2>
                    <p className="text-xs text-stone-500">
                      Selected {draft.selectedStaffIds.length} of {requestedStaffCount} requested
                      {!hasEventInterval && " · Enter date & time on Book Now to verify slot availability"}
                    </p>
                  </div>
                </div>

                {eligibleStaff.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] p-8 text-center">
                    <p className="text-sm font-semibold text-[#111111]">
                      No active Consultancy bouncers are available for the selected service(s)
                      {hasEventInterval ? " and time slot" : ""}.
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      You can continue to Book Now and Salem Bouncers will assign suitable staff.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {eligibleStaff.map((st) => {
                      const isSelected = selectedStaffSet.has(st.id);
                      return (
                        <div
                          key={st.id}
                          className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                            isSelected
                              ? "border-[#B8860B] bg-[#FFF4D3] ring-2 ring-[#E6B325]/50"
                              : "border-stone-200 bg-[#FAF9F6]"
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-3">
                                {st.photoUrl ? (
                                  <img
                                    src={st.photoUrl}
                                    alt={st.displayName}
                                    className="h-12 w-12 rounded-full border border-stone-200 object-cover"
                                  />
                                ) : (
                                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#111111] text-xs font-bold text-[#E6B325]">
                                    {st.displayName.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <h3 className="font-bold text-[#111111]">{st.displayName}</h3>
                                  <p className="text-xs text-stone-600">{st.serviceCategory}</p>
                                </div>
                              </div>
                              <span className="text-xs font-bold text-[#8F630A]">
                                {st.consultancyPriceInr ? inr(st.consultancyPriceInr) : "Quote"}
                              </span>
                            </div>

                            <dl className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-stone-700">
                              <div>
                                <dt className="text-[10px] text-stone-500">Gender / Exp</dt>
                                <dd>
                                  {st.gender} · {st.experienceYears} yrs
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[10px] text-stone-500">Height / Weight</dt>
                                <dd>
                                  {st.heightCm} cm
                                  {st.weightKg !== null ? ` / ${st.weightKg} kg` : ""}
                                </dd>
                              </div>
                              {st.specialization && (
                                <div className="col-span-2">
                                  <dt className="text-[10px] text-stone-500">Specialization</dt>
                                  <dd>{st.specialization}</dd>
                                </div>
                              )}
                              {st.location && (
                                <div className="col-span-2">
                                  <dt className="text-[10px] text-stone-500">Location</dt>
                                  <dd>{st.location}</dd>
                                </div>
                              )}
                            </dl>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStaff(st)}
                            className={`mt-4 w-full rounded-lg px-3 py-2 text-xs font-bold transition ${
                              isSelected
                                ? "bg-[#111111] text-[#E6B325] hover:bg-neutral-800"
                                : "border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-[#E6B325]"
                            }`}
                          >
                            {isSelected ? "Selected ✓ (Remove)" : "Select Bouncer"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <section className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm sm:p-6">
                <h2 className="text-base font-bold text-[#111111]">
                  Applicable Packages <span className="text-[#B8860B]">*</span>
                </h2>
                <p className="mb-4 text-xs text-stone-500">
                  Select at least one active package matching your selected service(s).
                </p>

                {eligiblePackages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] p-8 text-center">
                    <p className="text-sm font-semibold text-[#111111]">
                      No active packages match your selected service(s).
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Switch to Consultancy above or select a different service on Book Now.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {eligiblePackages.map((pkg) => {
                      const isSelected = pkg.id in draft.packageQuantities;
                      const qty = draft.packageQuantities[pkg.id] ?? 1;
                      return (
                        <div
                          key={pkg.id}
                          className={`rounded-xl border p-4 text-xs transition ${
                            isSelected
                              ? "border-[#B8860B] bg-[#FFF4D3]"
                              : "border-stone-200 bg-[#FAF9F6]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-[#111111]">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectionNotice(null);
                                  togglePackage(pkg.id);
                                }}
                                className="h-4 w-4 accent-[#B8860B]"
                              />
                              <PackageAvatar name={pkg.name} imageUrl={pkg.imageUrl} size="sm" />
                              <span>{pkg.name}</span>
                            </label>
                            <span className="text-sm font-bold text-[#8F630A]">
                              {inr(pkg.priceInr)}
                            </span>
                          </div>
                          <p className="mt-1 text-stone-700">{pkg.description}</p>
                          <p className="mt-1 text-[11px] text-stone-500">
                            Staff included: {pkg.includedStaffCount} · Duration: {pkg.durationLabel}
                            {pkg.includedServices.length > 0 &&
                              ` · Services: ${pkg.includedServices.map((s) => s.name).join(", ")}`}
                          </p>
                          {pkg.includedStaff && pkg.includedStaff.length > 0 && (
                            <p className="mt-0.5 text-[11px] text-stone-500">
                              Team: {pkg.includedStaff.map((st) => st.displayName).join(", ")}
                            </p>
                          )}
                          {isSelected && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <label className="font-semibold text-[#111111]">
                                Quantity:
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={qty}
                                  onChange={(e) =>
                                    updatePackageQty(pkg.id, Number(e.target.value))
                                  }
                                  className="ml-2 w-16 rounded border border-[#D8D8D8] bg-white px-2 py-1 text-xs"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm sm:px-6">
              <Link
                href="/customer/booking"
                className="rounded-xl border border-stone-300 px-5 py-2.5 text-xs font-bold text-[#292929] transition hover:border-[#111111]"
              >
                ← Back to Book Now
              </Link>
              <button
                type="button"
                onClick={handleContinue}
                className="rounded-xl bg-[#E6B325] px-6 py-2.5 text-xs font-bold text-[#111111] shadow-sm transition hover:bg-[#B8860B]"
              >
                Continue to Book Now →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
