import type {
  PublicPackageItem,
  PublicServiceItem,
  PublicStaffItem,
} from "@/types/booking-api";

/**
 * Filters Consultancy staff to those linked via StaffService to at least one selected service.
 * Returns an empty list when no services are selected.
 */
export function filterEligibleConsultancyStaff(
  staff: PublicStaffItem[],
  selectedServiceSlugs: string[],
): PublicStaffItem[] {
  if (selectedServiceSlugs.length === 0) return [];
  const selected = new Set(selectedServiceSlugs);
  return staff.filter((st) => (st.services ?? []).some((svc) => selected.has(svc.slug)));
}

/**
 * Filters Packages to those linked via PackageIncludedService to at least one selected service.
 * Returns an empty list when no services are selected.
 */
export function filterEligiblePackages(
  packages: PublicPackageItem[],
  selectedServiceSlugs: string[],
): PublicPackageItem[] {
  if (selectedServiceSlugs.length === 0) return [];
  const selected = new Set(selectedServiceSlugs);
  return packages.filter((pkg) =>
    pkg.includedServices.some((svc) => selected.has(svc.slug)),
  );
}

export interface PreselectedServiceResolution {
  validServiceSlugs: string[];
  invalidSlugs: string[];
}

/**
 * Validates URL-preselected service slugs against active database services,
 * preserving order and removing duplicates/invalid/inactive slugs.
 */
export function resolvePreselectedServiceSlugs(
  urlSlugs: string[],
  activeServices: PublicServiceItem[],
): PreselectedServiceResolution {
  const uniqueSlugs = [...new Set(urlSlugs.map((s) => s.trim()).filter(Boolean))];
  if (uniqueSlugs.length === 0) {
    return { validServiceSlugs: [], invalidSlugs: [] };
  }
  const activeSet = new Set(activeServices.map((s) => s.slug));
  const validServiceSlugs: string[] = [];
  const invalidSlugs: string[] = [];
  for (const slug of uniqueSlugs) {
    if (activeSet.has(slug)) {
      validServiceSlugs.push(slug);
    } else {
      invalidSlugs.push(slug);
    }
  }
  return { validServiceSlugs, invalidSlugs };
}

export interface PreselectedStaffResolution {
  validStaffIds: string[];
  derivedServiceSlugs: string[];
  notice: string | null;
}

/**
 * Resolves URL-preselected StaffProfile UUIDs against active consultancy staff and active services.
 * - Derives the deduplicated union of all active services linked to valid selected bouncers.
 * - Excludes inactive services and bouncers with no active service associations.
 * - Never substitutes another bouncer when a preselected bouncer is unavailable or has no active services.
 */
export function resolvePreselectedStaffBookingState(
  preselectedStaffIds: string[],
  catalogStaff: PublicStaffItem[],
  activeServices: PublicServiceItem[],
): PreselectedStaffResolution {
  const uniqueIds = [...new Set(preselectedStaffIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    return { validStaffIds: [], derivedServiceSlugs: [], notice: null };
  }

  const activeSlugSet = new Set(activeServices.map((s) => s.slug));
  const staffById = new Map(catalogStaff.map((st) => [st.id, st]));

  const validStaffIds: string[] = [];
  const derivedServiceSet = new Set<string>();
  const noServiceNames: string[] = [];
  let unavailableCount = 0;

  for (const id of uniqueIds) {
    const staff = staffById.get(id);
    if (!staff) {
      unavailableCount += 1;
      continue;
    }

    const activeLinkedSlugs = (staff.services ?? [])
      .map((svc) => svc.slug)
      .filter((slug) => activeSlugSet.has(slug));

    if (activeLinkedSlugs.length === 0) {
      noServiceNames.push(staff.displayName);
      continue;
    }

    validStaffIds.push(staff.id);
    for (const slug of activeLinkedSlugs) {
      derivedServiceSet.add(slug);
    }
  }

  const notices: string[] = [];
  if (noServiceNames.length > 0) {
    notices.push(
      `${noServiceNames.join(", ")} currently ${noServiceNames.length === 1 ? "has" : "have"} no active services assigned and could not be preselected.`,
    );
  }
  if (unavailableCount > 0) {
    notices.push(
      `${unavailableCount} preselected bouncer${unavailableCount === 1 ? " is" : "s are"} currently unavailable for consultancy booking.`,
    );
  }

  return {
    validStaffIds,
    derivedServiceSlugs: [...derivedServiceSet],
    notice: notices.length > 0 ? notices.join(" ") : null,
  };
}

export interface MergedPreselectedDraft {
  selectedServices: string[];
  selectedStaffIds: string[];
  staffCount: string;
  bookingModel: "CONSULTANCY";
}

/**
 * Merges URL-preselected staff IDs and their derived active services into the latest booking draft
 * without overwriting concurrent customer edits or silently truncating previously selected staff.
 */
export function mergePreselectedDraftState(
  prev: {
    selectedServices: string[];
    selectedStaffIds: string[];
    staffCount: string;
  },
  validStaffIds: string[],
  derivedServiceSlugs: string[],
): MergedPreselectedDraft {
  const selectedServices = [...new Set([...prev.selectedServices, ...derivedServiceSlugs])];
  const selectedStaffIds = [...new Set([...validStaffIds, ...prev.selectedStaffIds])];
  const parsedCount = Number.parseInt(prev.staffCount, 10);
  const currentCount = Number.isFinite(parsedCount) && parsedCount >= 1 ? parsedCount : 1;
  const staffCount = String(Math.max(currentCount, selectedStaffIds.length));

  return {
    selectedServices,
    selectedStaffIds,
    staffCount,
    bookingModel: "CONSULTANCY",
  };
}
