"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarCheck,
  Check,
  ChevronDown,
  Layers,
  Package as PackageIcon,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Modal from "@/components/shared/Modal";
import PackageAvatar from "@/components/shared/PackageAvatar";
import { BOOKING_DURATION_OPTIONS } from "@/lib/booking-constants";
import { useBookingDraft } from "@/context/BookingDraftContext";
import { DEFAULT_COUNTRY_ISO, HONEYPOT_FIELD } from "@/lib/enquiry-constants";
import { generateIdempotencyKey } from "@/lib/api/enquiry-client";
import {
  filterEligibleConsultancyStaff,
  filterEligiblePackages,
  mergePreselectedDraftState,
  resolvePreselectedServiceSlugs,
  resolvePreselectedStaffBookingState,
} from "@/lib/booking-catalog-filter";
import {
  BookingApiError,
  clearBookingCatalogCache,
  fetchBookingCatalog,
  peekBookingCatalogCache,
  submitBooking,
} from "@/lib/api/booking-client";
import {
  DEFAULT_COUNTRY,
  getCountryOptions,
  isPlausibleNumber,
  type CountryOption,
} from "@/lib/phone-countries";
import type {
  BookingCatalogData,
  BookingCreatedData,
  BookingRequestBody,
  PublicServiceItem,
} from "@/types/booking-api";
import { inr } from "@/utils/format";

const inputClass =
  "mt-1.5 h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-[13px] text-[#292929] outline-none transition placeholder:text-stone-400 hover:border-[#B8860B] focus:border-[#B8860B] focus:ring-2 focus:ring-[#E6B325]/20";

const labelClass =
  "flex items-center gap-2 text-[13px] font-medium text-[#292929]";

export default function BookingPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const idempotencyRef = useRef<{ key: string; signature: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const {
    draft,
    hydrated,
    updateDraft,
    toggleService,
    setSelectedStaffIds,
    removeSelectedStaffId,
    togglePackage,
    updatePackageQty,
    resetDraft,
  } = useBookingDraft();

  const [servicesList, setServicesList] = useState<PublicServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);
  const [serviceSearch, setServiceSearch] = useState("");
  const serviceDropdownRef = useRef<HTMLDivElement>(null);

  const [catalog, setCatalog] = useState<BookingCatalogData | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const catalogSeqRef = useRef(0);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);

  const [countries, setCountries] = useState<CountryOption[]>([DEFAULT_COUNTRY]);
  const [honeypot, setHoneypot] = useState("");

  const [preselectedStaffName, setPreselectedStaffName] = useState("");
  const [initialUrlStaffIds, setInitialUrlStaffIds] = useState<string[]>([]);
  const [initialUrlServiceSlugs, setInitialUrlServiceSlugs] = useState<string[]>([]);
  const urlReconciledRef = useRef(false);
  const serviceUrlReconciledRef = useRef(false);
  const preselectionSeqRef = useRef(0);
  const [preselectionLoading, setPreselectionLoading] = useState(false);
  const [preselectionError, setPreselectionError] = useState<string | null>(null);
  const [preselectionAttempt, setPreselectionAttempt] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<BookingCreatedData | null>(null);

  const eventDateTimeValue =
    draft.eventDate && draft.startTime ? `${draft.eventDate}T${draft.startTime.slice(0, 5)}` : "";
  const effectiveDuration = draft.duration.trim() || BOOKING_DURATION_OPTIONS[0];
  const hasEventInterval = Boolean(draft.eventDate.trim() && draft.startTime.trim());

  useEffect(() => {
    setCountries(getCountryOptions());
    const params = new URLSearchParams(window.location.search);
    setPreselectedStaffName(params.get("staff") || "");
    const rawIds = params.get("staffIds");
    if (rawIds) {
      setInitialUrlStaffIds(
        rawIds
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }

    const rawServices = [
      params.get("service") ?? "",
      ...(params.get("services") ?? "").split(","),
    ]
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawServices.length > 0) {
      setInitialUrlServiceSlugs([...new Set(rawServices)]);
    }

    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Fetch active services once on hydration (never re-fetched on date/time changes).
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    const applyServicesData = (services: PublicServiceItem[]) => {
      setServicesList(services);
      if (initialUrlServiceSlugs.length > 0 && !serviceUrlReconciledRef.current) {
        serviceUrlReconciledRef.current = true;
        const { validServiceSlugs, invalidSlugs } = resolvePreselectedServiceSlugs(
          initialUrlServiceSlugs,
          services,
        );
        if (validServiceSlugs.length > 0) {
          updateDraft((prev) => ({
            selectedServices: [...new Set([...prev.selectedServices, ...validServiceSlugs])],
          }));
        }
        if (invalidSlugs.length > 0) {
          setSelectionNotice(
            `Requested service${invalidSlugs.length === 1 ? "" : "s"} (${invalidSlugs.join(", ")}) ${invalidSlugs.length === 1 ? "is" : "are"} currently unavailable.`,
          );
        }
      }
    };

    const cached = peekBookingCatalogCache({ servicesOnly: true });
    if (cached) {
      applyServicesData(cached.data.services);
      setServicesError(null);
      setServicesLoading(false);
      if (!cached.isStale) return;
    } else {
      setServicesLoading(true);
      setServicesError(null);
    }

    fetchBookingCatalog(
      controller.signal,
      { servicesOnly: true },
      { forceRefresh: Boolean(cached?.isStale) },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        applyServicesData(data.services);
        setServicesError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cached) {
          setServicesError(err instanceof Error ? err.message : "Could not load services.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setServicesLoading(false);
      });

    return () => controller.abort();
  }, [hydrated, initialUrlServiceSlugs, updateDraft]);

  // Close searchable services dropdown on outside click or Escape.
  useEffect(() => {
    if (!serviceDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        serviceDropdownRef.current &&
        !serviceDropdownRef.current.contains(event.target as Node)
      ) {
        setServiceDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setServiceDropdownOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [serviceDropdownOpen]);

  const parsedStaffCount = Number.parseInt(draft.staffCount, 10);
  const requestedStaffCount =
    Number.isFinite(parsedStaffCount) && parsedStaffCount >= 1 ? parsedStaffCount : 1;
  const hasSelectedServices = draft.selectedServices.length > 0;
  const selectedServicesKey = useMemo(
    () => [...draft.selectedServices].sort().join(","),
    [draft.selectedServices],
  );

  // Fetch eligible bouncers & packages ONLY when at least one service is selected.
  useEffect(() => {
    if (!hydrated) return;
    if (!hasSelectedServices) {
      setCatalog(null);
      setCatalogError(null);
      setCatalogLoading(false);
      return;
    }

    const seq = ++catalogSeqRef.current;
    const controller = new AbortController();
    const filters = {
      serviceSlugs: draft.selectedServices,
      ...(hasEventInterval
        ? {
            eventDate: draft.eventDate.trim(),
            startTime: draft.startTime.trim(),
            duration: effectiveDuration,
          }
        : {}),
    };
    const cached = peekBookingCatalogCache(filters);
    if (cached) {
      setCatalog(cached.data);
      setCatalogError(null);
      setCatalogLoading(false);
      if (!cached.isStale) return;
    } else {
      setCatalogLoading(true);
    }

    const timer = window.setTimeout(() => {
      fetchBookingCatalog(controller.signal, filters, {
        forceRefresh: Boolean(cached?.isStale),
      })
        .then((data) => {
          if (controller.signal.aborted || seq !== catalogSeqRef.current) return;
          setCatalog(data);
          setCatalogError(null);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          if (seq !== catalogSeqRef.current) return;
          if (!cached) {
            setCatalog(null);
            setCatalogError(err instanceof Error ? err.message : "Could not verify staff availability.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && seq === catalogSeqRef.current) {
            setCatalogLoading(false);
          }
        });
    }, cached ? 0 : 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    hydrated,
    hasSelectedServices,
    selectedServicesKey,
    hasEventInterval,
    draft.eventDate,
    draft.startTime,
    effectiveDuration,
  ]);

  const eligibleStaffIds = useMemo(() => {
    if (!catalog) return new Set<string>();
    return new Set(
      filterEligibleConsultancyStaff(catalog.staff, draft.selectedServices).map((st) => st.id),
    );
  }, [catalog, draft.selectedServices]);

  // When arriving from Team page with ?staffIds=<uuid>, resolve all active services linked to the
  // preselected bouncer(s) and keep both the derived services and selected staff UUIDs in the draft.
  useEffect(() => {
    if (!hydrated || initialUrlStaffIds.length === 0 || urlReconciledRef.current) {
      setPreselectionLoading(false);
      return;
    }

    const seq = ++preselectionSeqRef.current;
    const controller = new AbortController();
    setPreselectionLoading(true);
    setPreselectionError(null);

    fetchBookingCatalog(controller.signal)
      .then((data) => {
        if (controller.signal.aborted || seq !== preselectionSeqRef.current || urlReconciledRef.current) {
          return;
        }
        urlReconciledRef.current = true;

        const { validStaffIds, derivedServiceSlugs, notice } =
          resolvePreselectedStaffBookingState(initialUrlStaffIds, data.staff, data.services);

        if (validStaffIds.length > 0 && derivedServiceSlugs.length > 0) {
          updateDraft((prev) =>
            mergePreselectedDraftState(prev, validStaffIds, derivedServiceSlugs),
          );
          setServicesList((prev) => (prev.length > 0 ? prev : data.services));
        }

        if (notice) {
          setSelectionNotice(notice);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (controller.signal.aborted || seq !== preselectionSeqRef.current) return;
        setPreselectionError(
          err instanceof Error
            ? err.message
            : "Could not load preselected bouncer details. Please retry.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted && seq === preselectionSeqRef.current) {
          setPreselectionLoading(false);
        }
      });

    return () => controller.abort();
  }, [hydrated, initialUrlStaffIds, preselectionAttempt, updateDraft]);

  // Reconcile legacy ?staff=<name> URL preselection once a service-specific catalog response arrives.
  useEffect(() => {
    if (
      !catalog ||
      !hydrated ||
      !hasSelectedServices ||
      catalogLoading ||
      urlReconciledRef.current ||
      !preselectedStaffName ||
      initialUrlStaffIds.length > 0
    ) {
      return;
    }
    urlReconciledRef.current = true;

    const eligibleStaff = catalog.staff.filter((s) => eligibleStaffIds.has(s.id));
    const match = eligibleStaff.find(
      (s) => s.displayName.toLowerCase() === preselectedStaffName.toLowerCase(),
    );
    if (!match) {
      setSelectionNotice(
        `Preselected bouncer "${preselectedStaffName}" is unavailable for the selected service(s).`,
      );
      return;
    }

    const merged = [...new Set([...draft.selectedStaffIds, match.id])].slice(
      0,
      requestedStaffCount,
    );
    setSelectedStaffIds(merged);
    updateDraft({ bookingModel: "CONSULTANCY" });
  }, [
    catalog,
    catalogLoading,
    hydrated,
    hasSelectedServices,
    eligibleStaffIds,
    initialUrlStaffIds,
    preselectedStaffName,
    draft.selectedStaffIds,
    requestedStaffCount,
    setSelectedStaffIds,
    updateDraft,
  ]);

  const eligiblePackages = useMemo(
    () => (catalog ? filterEligiblePackages(catalog.packages, draft.selectedServices) : []),
    [catalog, draft.selectedServices],
  );

  // Revalidate selected staff and packages when services, schedule, or requested staff count change.
  useEffect(() => {
    if (!catalog || !hydrated) return;

    const reasons: string[] = [];
    const nextStaffIds = draft.selectedStaffIds
      .filter((id) => eligibleStaffIds.has(id))
      .slice(0, requestedStaffCount);
    const removedStaffCount = draft.selectedStaffIds.length - nextStaffIds.length;
    if (removedStaffCount > 0) {
      setSelectedStaffIds(nextStaffIds);
      reasons.push(
        `${removedStaffCount} selected bouncer${removedStaffCount === 1 ? "" : "s"} removed (not eligible for the current service, schedule, or staff count)`,
      );
    }

    const eligiblePkgIds = new Set(eligiblePackages.map((p) => p.id));
    const currentPkgEntries = Object.entries(draft.packageQuantities);
    const nextPkgEntries = currentPkgEntries.filter(([pkgId]) => eligiblePkgIds.has(pkgId));
    const removedPkgCount = currentPkgEntries.length - nextPkgEntries.length;
    if (removedPkgCount > 0) {
      updateDraft({ packageQuantities: Object.fromEntries(nextPkgEntries) });
      reasons.push(
        `${removedPkgCount} selected package${removedPkgCount === 1 ? "" : "s"} removed (not applicable to your current service selection)`,
      );
    }

    if (reasons.length > 0) {
      setSelectionNotice(`${reasons.join("; ")}.`);
    }
  }, [
    catalog,
    hydrated,
    eligibleStaffIds,
    eligiblePackages,
    requestedStaffCount,
    draft.selectedStaffIds,
    draft.packageQuantities,
    setSelectedStaffIds,
    updateDraft,
  ]);

  const selectedStaffItems = useMemo(() => {
    if (!catalog) return [];
    const byId = new Map(catalog.staff.map((s) => [s.id, s]));
    return draft.selectedStaffIds
      .map((id) => byId.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [catalog, draft.selectedStaffIds]);

  const selectedServiceItems = useMemo(() => {
    const selectedSet = new Set(draft.selectedServices);
    return servicesList.filter((s) => selectedSet.has(s.slug));
  }, [servicesList, draft.selectedServices]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return servicesList;
    return servicesList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q),
    );
  }, [servicesList, serviceSearch]);

  const selectedPackageItems = useMemo(() => {
    return eligiblePackages
      .filter((pkg) => pkg.id in draft.packageQuantities)
      .map((pkg) => ({ ...pkg, quantity: draft.packageQuantities[pkg.id] ?? 1 }));
  }, [eligiblePackages, draft.packageQuantities]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const phoneInput = draft.mobileNumber.trim();
    if (!isPlausibleNumber(phoneInput, draft.countryIso)) {
      setFieldErrors({ mobileNumber: "Enter a valid mobile number for the selected country." });
      setSubmitError("Please correct the highlighted fields and try again.");
      return;
    }

    const emailInput = draft.email.trim();
    if (!emailInput) {
      setFieldErrors({ email: "Email address is required." });
      setSubmitError("Please correct the highlighted fields and try again.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)) {
      setFieldErrors({ email: "Enter a valid email address." });
      setSubmitError("Please correct the highlighted fields and try again.");
      return;
    }

    if (draft.selectedServices.length === 0) {
      setFieldErrors({ serviceSlugs: "Select at least one service." });
      setSubmitError("Please select at least one required service.");
      return;
    }

    if (draft.bookingModel === "CONSULTANCY" && draft.selectedStaffIds.length > requestedStaffCount) {
      setFieldErrors({
        selectedStaffIds: `You can select at most ${requestedStaffCount} staff member(s) matching your requested staff count.`,
      });
      setSubmitError("Please adjust your selected staff profiles to match the requested staff count.");
      return;
    }

    const selectedPackages = selectedPackageItems.map((pkg) => ({
      packageId: pkg.id,
      quantity: pkg.quantity,
    }));

    if (draft.bookingModel === "PACKAGE" && selectedPackages.length === 0) {
      setFieldErrors({
        selectedPackages: "Select at least one package for a Package booking.",
      });
      setSubmitError("Please select at least one package, or switch to Consultancy.");
      return;
    }

    const derivedEventType = (
      selectedServiceItems.map((s) => s.name).join(", ") ||
      draft.selectedServices.join(", ")
    ).slice(0, 100);

    const payload: BookingRequestBody = {
      fullName: draft.fullName.trim(),
      countryIso: draft.countryIso,
      mobileNumber: phoneInput,
      email: emailInput,
      bookingModel: draft.bookingModel,
      eventType: derivedEventType,
      eventDate: draft.eventDate.trim(),
      startTime: draft.startTime.trim(),
      duration: effectiveDuration,
      venue: draft.venue.trim(),
      staffCount: Number(draft.staffCount || "1"),
      serviceSlugs: draft.selectedServices,
      selectedStaffIds: draft.bookingModel === "CONSULTANCY" ? draft.selectedStaffIds : [],
      selectedPackages: draft.bookingModel === "PACKAGE" ? selectedPackages : [],
      notes: draft.notes.trim() || undefined,
      [HONEYPOT_FIELD]: honeypot,
    };

    const signature = JSON.stringify(payload);
    if (idempotencyRef.current?.signature !== signature) {
      idempotencyRef.current = { key: generateIdempotencyKey(), signature };
    }

    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitBooking(payload, idempotencyRef.current.key, controller.signal);
      clearBookingCatalogCache();
      setReceipt(created);
      resetDraft();
      setHoneypot("");
      idempotencyRef.current = null;
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof BookingApiError) {
        setFieldErrors(error.fieldErrors);
        setSubmitError(
          Object.keys(error.fieldErrors).length > 0
            ? "Please correct the highlighted fields and try again."
            : error.message,
        );
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
      abortRef.current = null;
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div
      className="relative isolate min-h-dvh w-full overflow-x-hidden bg-[#F5F3EB] text-[#292929]"
      style={{
        backgroundImage:
          "radial-gradient(rgba(184, 134, 11, 0.14) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[0.86fr_1.34fr] lg:gap-7 lg:px-8 lg:py-8 xl:gap-8">
        {/* LEFT PANEL – TWO STACKED BRANDING & PROCESS BOXES */}
        <section className="flex flex-col gap-3.5 self-start">
          {/* BOX 1 – BRANDING + WHY CHOOSE US */}
          <div className="rounded-[24px] border border-[#E6B325]/35 bg-[#111111] p-6 text-white shadow-[0_20px_50px_rgba(17,17,17,0.16)] sm:p-8">
            <div className="flex items-center gap-3">
              <span className="font-highlight text-[11px] font-medium uppercase tracking-[0.22em] text-[#E6B325]">
                SALEM BOUNCERS
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-[#E6B325]/60 to-transparent" />
            </div>

            <h1 className="font-heading mt-5 text-[clamp(2rem,3.2vw,3rem)] font-semibold leading-[1.1] tracking-tight text-white">
              Your Safety,
              <span className="mt-1 block text-[#E6B325]">Our Priority.</span>
            </h1>

            <p className="mt-4 max-w-[380px] text-[14.5px] leading-relaxed text-stone-300">
              Professional security services for your special events.
            </p>

            <div className="mt-7 border-t border-white/10 pt-6">
              <p className="font-highlight text-[11px] font-medium uppercase tracking-[0.2em] text-[#E6B325]">
                WHY CHOOSE US
              </p>

              <div className="mt-4 space-y-3.5">
                {[
                  {
                    title: "Trained & Verified Staff",
                    description: "Professional and trusted security team.",
                    Icon: ShieldCheck,
                  },
                  {
                    title: "Flexible Staffing",
                    description: "Individual bouncers and service packages.",
                    Icon: Layers,
                  },
                  {
                    title: "Easy Booking",
                    description: "Simple requests and booking tracking.",
                    Icon: CalendarCheck,
                  },
                ].map(({ title, description, Icon }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3.5 rounded-xl border border-[#E6B325]/20 bg-white/[0.03] px-4 py-3.5 transition hover:border-[#E6B325]/45"
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E6B325]/40 bg-[#E6B325]/10 text-[#E6B325]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-[13.5px] font-semibold text-white">
                        {title}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-stone-400">
                        {description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* BOX 2 – HOW IT WORKS */}
          <div className="rounded-[24px] border border-[#E6B325]/35 bg-[#111111] p-6 text-white shadow-[0_20px_50px_rgba(17,17,17,0.16)] sm:p-8">
            <p className="font-highlight text-[11px] font-medium uppercase tracking-[0.2em] text-[#E6B325]">
              HOW IT WORKS
            </p>

            <div className="relative mt-5 space-y-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-4 left-3.5 top-4 w-px bg-gradient-to-b from-[#E6B325]/70 via-[#E6B325]/35 to-transparent"
                />
                {[
                  {
                    step: "01",
                    title: "Submit Your Request",
                    description: "Tell us about your event requirements.",
                  },
                  {
                    step: "02",
                    title: "Availability Check",
                    description: "Our team checks staff and service availability.",
                  },
                  {
                    step: "03",
                    title: "Receive Quotation",
                    description: "Our team contacts you with availability and quotation.",
                  },
                ].map((item) => (
                  <div key={item.step} className="relative flex items-start gap-4">
                    <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E6B325]/70 bg-[#111111] text-[11px] font-semibold text-[#E6B325] shadow-[0_0_0_4px_#111111]">
                      {item.step}
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="font-heading text-[13.5px] font-semibold text-white">
                        {item.step} – {item.title}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-stone-400">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
            </div>

            <div className="mt-6 border-t border-white/10 pt-5">
              <Link
                href="/customer/track"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E6B325]/45 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-[#E6B325] transition hover:border-[#E6B325] hover:bg-[#E6B325]/15"
              >
                Already submitted? Track Booking →
              </Link>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL – BOOKING FORM */}
        <section className="flex min-w-0 flex-col">
          <div className="flex flex-1 flex-col rounded-[24px] border border-[#E6B325]/35 bg-white p-5 shadow-[0_20px_50px_rgba(17,17,17,0.08)] sm:p-7 xl:p-8">
            <div className="border-b border-stone-200 pb-4">
              <h2 className="font-heading text-[clamp(1.4rem,2.1vw,1.9rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                Book Your <span className="text-[#B8860B]">Bouncer Service</span>
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600">
                Tell us about your event. Our team will contact you with availability and quotation.
              </p>
            </div>

            {submitError && (
              <div role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {submitError}
              </div>
            )}

            <form ref={formRef} onSubmit={handleSubmit} className="mt-5 flex flex-1 flex-col space-y-6">
              {/* HONEYPOT */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  name={HONEYPOT_FIELD}
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* CUSTOMER & EVENT DETAILS */}
              <div>
                <h3 className="mb-3 text-[13px] font-bold uppercase tracking-[0.5px] text-[#171717]">
                  <span className="mr-2 text-[#B8860B]">✦</span>
                  Customer &amp; Event Details
                </h3>

                <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="name" className={labelClass}>
                      Full name <span className="text-[#B8860B]">*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      required
                      minLength={2}
                      placeholder="Enter your full name"
                      value={draft.fullName}
                      onChange={(e) => updateDraft({ fullName: e.target.value })}
                      className={inputClass}
                    />
                    {fieldErrors.fullName && <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>}
                  </div>

                  <div>
                    <label htmlFor="email" className={labelClass}>
                      Email address <span className="text-[#B8860B]">*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={draft.email}
                      onChange={(e) => {
                        updateDraft({ email: e.target.value });
                        if (fieldErrors.email) {
                          setFieldErrors(({ email: _removed, ...rest }) => rest);
                        }
                      }}
                      className={inputClass}
                    />
                    {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="phone" className={labelClass}>
                      Mobile number <span className="text-[#B8860B]">*</span>
                    </label>
                    <div className="mt-1 flex gap-2">
                      <select
                        aria-label="Country calling code"
                        value={draft.countryIso}
                        onChange={(e) => updateDraft({ countryIso: e.target.value })}
                        className="h-[39px] w-[118px] shrink-0 rounded-[9px] border border-[#D8D8D8] bg-white px-2 text-[12px] text-[#171717]"
                      >
                        {countries.map((c) => (
                          <option key={c.iso} value={c.iso}>
                            {c.iso} ({c.dialCode})
                          </option>
                        ))}
                      </select>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        placeholder="98765 43210"
                        value={draft.mobileNumber}
                        onChange={(e) => updateDraft({ mobileNumber: e.target.value })}
                        className={`${inputClass} !mt-0`}
                      />
                    </div>
                    {fieldErrors.mobileNumber && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.mobileNumber}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="event_datetime" className={labelClass}>
                      Event Date &amp; Time <span className="text-[#B8860B]">*</span>
                    </label>
                    <input
                      id="event_datetime"
                      name="event_datetime"
                      type="datetime-local"
                      min={`${todayIso}T00:00`}
                      required
                      value={eventDateTimeValue}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!raw) {
                          updateDraft({ eventDate: "", startTime: "" });
                        } else {
                          const [datePart = "", timePart = ""] = raw.split("T");
                          updateDraft({
                            eventDate: datePart,
                            startTime: timePart.slice(0, 5),
                          });
                        }
                        if (fieldErrors.eventDate || fieldErrors.startTime) {
                          setFieldErrors(({ eventDate: _ed, startTime: _st, ...rest }) => rest);
                        }
                      }}
                      className={inputClass}
                    />
                    {hasEventInterval && (
                      <p className="mt-1 text-[11px] text-stone-600">
                        Selected: {draft.eventDate} at {draft.startTime}
                      </p>
                    )}
                    {(fieldErrors.eventDate || fieldErrors.startTime) && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.eventDate || fieldErrors.startTime}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="staff_count" className={labelClass}>
                      Number of staff required <span className="text-[#B8860B]">*</span>
                    </label>
                    <input
                      id="staff_count"
                      name="staff_count"
                      type="number"
                      min={1}
                      max={500}
                      value={draft.staffCount}
                      onChange={(e) => updateDraft({ staffCount: e.target.value })}
                      required
                      className={inputClass}
                    />
                    {fieldErrors.staffCount && <p className="mt-1 text-xs text-red-600">{fieldErrors.staffCount}</p>}
                  </div>

                  <div className={draft.duration === "Multiple days" ? "sm:col-span-2" : ""}>
                    <label htmlFor="venue" className={labelClass}>
                      Venue / location <span className="text-[#B8860B]">*</span>
                    </label>
                    <input
                      id="venue"
                      name="venue"
                      type="text"
                      required
                      minLength={3}
                      placeholder="Enter venue name & city"
                      value={draft.venue}
                      onChange={(e) => updateDraft({ venue: e.target.value })}
                      className={inputClass}
                    />
                    {fieldErrors.venue && <p className="mt-1 text-xs text-red-600">{fieldErrors.venue}</p>}
                  </div>
                </div>
              </div>

              {/* SERVICES REQUIRED */}
              <div className="border-t border-[#E5DEC9] pt-4">
                {servicesError && (
                  <p className="mb-2 rounded bg-red-50 p-2 text-xs text-red-700">{servicesError}</p>
                )}
                {catalogError && (
                  <p className="mb-2 rounded bg-red-50 p-2 text-xs text-red-700">{catalogError}</p>
                )}
                {preselectionLoading && (
                  <p className="mb-2 rounded-lg border border-[#E5DEC9] bg-[#F5F3EB] px-3 py-2 text-xs text-stone-700">
                    Loading preselected bouncer and matching services…
                  </p>
                )}
                {preselectionError && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span>{preselectionError}</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearBookingCatalogCache();
                        setPreselectionError(null);
                        setPreselectionAttempt((n) => n + 1);
                      }}
                      className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {selectionNotice && (
                  <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span>{selectionNotice}</span>
                    <button
                      type="button"
                      onClick={() => setSelectionNotice(null)}
                      className="font-semibold text-amber-800 hover:text-amber-950"
                      aria-label="Dismiss notice"
                    >
                      ×
                    </button>
                  </div>
                )}

                <h3 className="font-heading mb-2.5 text-[14px] font-semibold text-[#111111]">
                  <span className="mr-2 text-[#B8860B]">✦</span>
                  Services required <span className="text-[#B8860B]">*</span>
                </h3>

                {/* Selected service chips */}
                {selectedServiceItems.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {selectedServiceItems.map((service) => (
                      <span
                        key={service.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#B8860B]/45 bg-[#F5F3EB] px-3 py-1 text-xs font-medium text-[#111111]"
                      >
                        <span>{service.icon}</span>
                        <span>{service.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectionNotice(null);
                            toggleService(service.slug);
                          }}
                          className="ml-0.5 rounded-full p-0.5 text-stone-500 transition hover:bg-[#E6B325]/25 hover:text-[#111111]"
                          aria-label={`Remove ${service.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Compact searchable multi-select dropdown */}
                <div ref={serviceDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setServiceDropdownOpen((prev) => !prev)}
                    aria-expanded={serviceDropdownOpen}
                    aria-haspopup="listbox"
                    className={`${inputClass} flex items-center justify-between text-left ${
                      serviceDropdownOpen ? "border-[#B8860B] ring-2 ring-[#E6B325]/20" : ""
                    }`}
                  >
                    <span className={selectedServiceItems.length === 0 ? "text-stone-400" : "font-medium text-[#111111]"}>
                      {servicesLoading
                        ? "Loading services…"
                        : selectedServiceItems.length === 0
                          ? "Select one or more services…"
                          : `${selectedServiceItems.length} service${selectedServiceItems.length === 1 ? "" : "s"} selected`}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-stone-500 transition-transform ${
                        serviceDropdownOpen ? "rotate-180 text-[#B8860B]" : ""
                      }`}
                    />
                  </button>

                  {serviceDropdownOpen && (
                    <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-[#B8860B]/40 bg-white p-2.5 shadow-[0_16px_40px_rgba(17,17,17,0.12)]">
                      <div className="relative mb-2">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                        <input
                          type="search"
                          value={serviceSearch}
                          onChange={(e) => setServiceSearch(e.target.value)}
                          placeholder="Search services…"
                          className="h-9 w-full rounded-lg border border-stone-200 bg-[#F5F3EB]/60 pl-8 pr-3 text-xs text-[#292929] outline-none focus:border-[#B8860B] focus:bg-white"
                        />
                      </div>
                      <div role="listbox" aria-multiselectable="true" className="max-h-56 space-y-1 overflow-y-auto">
                        {filteredServices.length === 0 ? (
                          <p className="px-2 py-3 text-center text-xs text-stone-500">
                            {servicesLoading ? "Loading services…" : "No matching active services found."}
                          </p>
                        ) : (
                          filteredServices.map((service) => {
                            const checked = draft.selectedServices.includes(service.slug);
                            return (
                              <button
                                key={service.id}
                                type="button"
                                role="option"
                                aria-selected={checked}
                                onClick={() => {
                                  setSelectionNotice(null);
                                  toggleService(service.slug);
                                }}
                                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition ${
                                  checked
                                    ? "border border-[#B8860B]/35 bg-[#F5F3EB] font-semibold text-[#111111]"
                                    : "text-[#292929] hover:bg-stone-50"
                                }`}
                              >
                                <span className="text-base">{service.icon}</span>
                                <span className="flex-1">{service.name}</span>
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    checked
                                      ? "border-[#B8860B] bg-[#E6B325] text-[#111111]"
                                      : "border-stone-300 bg-white"
                                  }`}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-2">
                        <span className="text-[11px] text-stone-500">
                          {selectedServiceItems.length} selected
                        </span>
                        <button
                          type="button"
                          onClick={() => setServiceDropdownOpen(false)}
                          className="rounded-lg bg-[#111111] px-3 py-1 text-[11px] font-medium text-[#E6B325] transition hover:bg-neutral-800"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {catalogLoading && hasSelectedServices && (
                  <p className="mt-2 text-xs text-stone-500">Loading eligible bouncers and packages…</p>
                )}
                {fieldErrors.serviceSlugs && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.serviceSlugs}</p>
                )}
              </div>

                {/* BOOKING MODEL */}
              <div className="border-t border-stone-200 pt-5">
                <h3 className="font-heading mb-2.5 text-[14px] font-semibold text-[#111111]">
                  <span className="mr-2 text-[#B8860B]">◆</span>
                  Choose booking model
                </h3>
                {!hasSelectedServices ? (
                  <p className="rounded-xl border border-[#E6B325]/40 bg-[#F5F3EB] p-3 text-xs text-[#292929]">
                    Select at least one service above to access Consultancy bouncer selection or Packages.
                  </p>
                ) : (
                  <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      {
                        value: "CONSULTANCY",
                        title: "Consultancy – Individual Staff",
                        subtitle: "Select individual verified bouncers for your event",
                        Icon: Users,
                      },
                      {
                        value: "PACKAGE",
                        title: "Package – Service Package",
                        subtitle: "Choose a bundled team package for your service",
                        Icon: PackageIcon,
                      },
                    ] as const
                  ).map(({ value, title, subtitle, Icon }) => {
                    const active = draft.bookingModel === value;
                    return (
                      <label
                        key={value}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                          active
                            ? "border-[#B8860B] bg-[#F5F3EB] text-[#111111] shadow-sm"
                            : "border-stone-200 bg-white text-[#292929] hover:border-[#B8860B]/60"
                        }`}
                      >
                        <input
                          type="radio"
                          name="bookingModel"
                          value={value}
                          checked={active}
                          onChange={() => updateDraft({ bookingModel: value })}
                          className="sr-only"
                        />
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                            active
                              ? "border-[#B8860B] bg-[#E6B325]/25 text-[#111111]"
                              : "border-stone-200 bg-stone-50 text-stone-600"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#111111]">{title}</p>
                          <p className="mt-0.5 text-[11px] text-stone-600">{subtitle}</p>
                        </div>
                        <span
                          className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            active ? "border-[#B8860B] bg-[#E6B325]" : "border-stone-300 bg-white"
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5 text-[#111111]" />}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {/* CONSULTANCY SECTION: SELECT VIA TEAM PAGE */}
                {draft.bookingModel === "CONSULTANCY" && (
                  <div className="mt-4 rounded-xl border border-[#E5DEC9] bg-white/85 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-bold uppercase text-[#171717]">
                          Selected staff profiles (optional · up to {requestedStaffCount})
                        </h4>
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          {hasEventInterval
                            ? `Browse and select up to ${requestedStaffCount} available bouncer${requestedStaffCount === 1 ? "" : "s"} for your selected date, time, and service(s) on the Team page, or leave empty to let Salem Bouncers assign suitable staff.`
                            : "Enter your event date and start time above to check available Consultancy bouncers for your slot."}
                        </p>
                      </div>
                      {preselectionLoading ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-[#111111]/60 px-3.5 py-2 text-xs font-semibold text-[#FFD45C]/80"
                        >
                          Loading Selection…
                        </button>
                      ) : (
                        <Link
                          href="/customer/booking/select"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#FFD45C] transition hover:bg-neutral-800"
                        >
                          Select Bouncer
                        </Link>
                      )}
                    </div>

                    {selectedStaffItems.length > 0 ? (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedStaffItems.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-start justify-between gap-2 rounded-lg border border-[#B8860B] bg-[#FFF4D3] p-2.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#171717]">{st.displayName}</span>
                                <span className="font-semibold text-[#8F630A]">
                                  {st.consultancyPriceInr ? inr(st.consultancyPriceInr) : "Quote"}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-700">
                                {st.serviceCategory} · {st.gender} · {st.heightCm} cm / {st.weightKg} kg
                              </p>
                              <p className="text-[11px] text-stone-600">
                                {st.experienceYears} yrs · {st.specialization} · {st.location}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${st.displayName}`}
                              onClick={() => removeSelectedStaffId(st.id)}
                              className="rounded px-1.5 py-0.5 text-xs font-bold text-stone-600 hover:bg-white hover:text-red-600"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : hasEventInterval && !catalogLoading && !catalogError && eligibleStaffIds.size === 0 ? (
                      <p className="mt-2.5 text-xs text-amber-800">
                        No active bouncers are currently available for your selected service(s) and time slot. You can still submit your booking and Salem Bouncers will assign suitable staff.
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs text-stone-500">
                        No specific staff selected yet. Salem Bouncers will assign suitable staff for your event.
                      </p>
                    )}

                    {fieldErrors.selectedStaffIds && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.selectedStaffIds}</p>
                    )}
                  </div>
                )}

                {/* PACKAGE SECTION */}
                {draft.bookingModel === "PACKAGE" && (
                  <div className="mt-4 rounded-xl border border-[#E5DEC9] bg-white/85 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase text-[#171717]">
                          Selected package <span className="text-[#B8860B]">*</span>
                        </h4>
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          Choose a service package on the selection page for your selected service(s).
                        </p>
                      </div>
                      <Link
                        href="/customer/booking/select"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#FFD45C] transition hover:bg-neutral-800"
                      >
                        {selectedPackageItems.length > 0 ? "Change Package" : "Select Package"}
                      </Link>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2">
                      {selectedPackageItems.length > 0 ? (
                        selectedPackageItems.map((pkg) => (
                          <div
                            key={pkg.id}
                            className="rounded-lg border border-[#B8860B] bg-[#FFF4D3] p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <PackageAvatar name={pkg.name} imageUrl={pkg.imageUrl} size="sm" />
                                <span className="font-bold text-[#171717]">{pkg.name}</span>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <span className="font-bold text-[#8F630A]">{inr(pkg.priceInr)}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${pkg.name}`}
                                  onClick={() => togglePackage(pkg.id)}
                                  className="rounded px-1.5 py-0.5 text-xs font-bold text-stone-600 hover:bg-white hover:text-red-600"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                            <p className="mt-1.5 text-stone-600">{pkg.description}</p>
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
                            {pkg.conditions && (
                              <p className="mt-0.5 text-[11px] text-stone-500">Conditions: {pkg.conditions}</p>
                            )}
                            <div className="mt-2 flex items-center gap-2">
                              <label className="text-[11px] font-semibold">
                                Quantity:
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={pkg.quantity}
                                  onChange={(e) => updatePackageQty(pkg.id, Number(e.target.value))}
                                  className="ml-2 w-16 rounded border border-[#D8D8D8] bg-white px-2 py-0.5 text-xs"
                                />
                              </label>
                            </div>
                          </div>
                        ))
                      ) : !catalogLoading && !catalogError && eligiblePackages.length === 0 ? (
                        <p className="py-1 text-xs text-amber-800">
                          No active packages match your selected service(s). Please switch to Consultancy or select another service.
                        </p>
                      ) : (
                        <p className="py-1 text-xs text-stone-500">
                          No package selected yet. Click &ldquo;Select Package&rdquo; to choose an eligible package.
                        </p>
                      )}
                    </div>
                    {fieldErrors.selectedPackages && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.selectedPackages}</p>
                    )}
                  </div>
                )}
                  </>
                )}
              </div>

              {/* NOTES */}
              <div>
                <label htmlFor="notes" className={labelClass}>
                  Special requirements or notes
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={2}
                  placeholder="Additional requirements, dress code, or venue instructions..."
                  value={draft.notes}
                  onChange={(e) => updateDraft({ notes: e.target.value })}
                  className="mt-1 min-h-[58px] w-full resize-y rounded-lg border border-[#D8D8D8] bg-white px-3.5 py-2 text-[12px] text-[#171717] outline-none focus:border-[#B8860B]"
                />
              </div>

              {/* SINGLE SUBMIT BUTTON */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6B325] to-[#D4A017] px-5 text-[14px] font-semibold text-[#111111] shadow-[0_8px_24px_rgba(184,134,11,0.28)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:opacity-55"
                >
                  {submitting ? "Submitting Request…" : "Submit Booking Request →"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      {/* CONFIRMATION MODAL */}
      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Booking request received"
      >
        {receipt && (
          <div className="space-y-3 text-sm">
            <p className="text-stone-700">{receipt.message}</p>
            <div className="rounded-lg bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Booking reference</p>
              <p className="font-mono text-lg font-bold text-[#171717]">{receipt.referenceNumber}</p>
              <p className="mt-1 text-xs text-stone-500">Current status: Pending</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/customer/track?ref=${encodeURIComponent(receipt.referenceNumber)}`}
                className="btn btn-sm"
              >
                Track booking
              </Link>
              <button type="button" className="btn-o btn-sm" onClick={() => setReceipt(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
