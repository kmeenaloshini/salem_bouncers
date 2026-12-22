"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearBookingDraft,
  INITIAL_BOOKING_DRAFT,
  readBookingDraft,
  writeBookingDraft,
  type BookingDraftState,
} from "@/lib/booking-selection-storage";

interface BookingDraftContextValue {
  draft: BookingDraftState;
  hydrated: boolean;
  updateDraft: (
    patch:
      | Partial<BookingDraftState>
      | ((prev: BookingDraftState) => Partial<BookingDraftState>),
  ) => void;
  toggleService: (slug: string) => void;
  setSelectedStaffIds: (ids: string[]) => void;
  toggleSelectedStaffId: (id: string) => void;
  removeSelectedStaffId: (id: string) => void;
  togglePackage: (id: string) => void;
  updatePackageQty: (id: string, qty: number) => void;
  resetDraft: () => void;
}

const BookingDraftContext = createContext<BookingDraftContextValue | null>(null);

export function BookingDraftProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<BookingDraftState>(INITIAL_BOOKING_DRAFT);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setDraft(readBookingDraft());
    setHydrated(true);
  }, []);

  const commit = useCallback((updater: (prev: BookingDraftState) => BookingDraftState) => {
    setDraft((prev) => {
      const next = updater(prev);
      writeBookingDraft(next);
      return next;
    });
  }, []);

  const updateDraft = useCallback(
    (
      patch:
        | Partial<BookingDraftState>
        | ((prev: BookingDraftState) => Partial<BookingDraftState>),
    ) => {
      commit((prev) => ({
        ...prev,
        ...(typeof patch === "function" ? patch(prev) : patch),
      }));
    },
    [commit],
  );

  const toggleService = useCallback(
    (slug: string) => {
      commit((prev) => ({
        ...prev,
        selectedServices: prev.selectedServices.includes(slug)
          ? prev.selectedServices.filter((s) => s !== slug)
          : [...prev.selectedServices, slug],
      }));
    },
    [commit],
  );

  const setSelectedStaffIds = useCallback(
    (ids: string[]) => {
      commit((prev) => ({
        ...prev,
        selectedStaffIds: [...new Set(ids)],
      }));
    },
    [commit],
  );

  const toggleSelectedStaffId = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        selectedStaffIds: prev.selectedStaffIds.includes(id)
          ? prev.selectedStaffIds.filter((x) => x !== id)
          : [...prev.selectedStaffIds, id],
      }));
    },
    [commit],
  );

  const removeSelectedStaffId = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        selectedStaffIds: prev.selectedStaffIds.filter((x) => x !== id),
      }));
    },
    [commit],
  );

  const togglePackage = useCallback(
    (id: string) => {
      commit((prev) => {
        if (id in prev.packageQuantities) {
          const next = { ...prev.packageQuantities };
          delete next[id];
          return { ...prev, packageQuantities: next };
        }
        return {
          ...prev,
          packageQuantities: { ...prev.packageQuantities, [id]: 1 },
        };
      });
    },
    [commit],
  );

  const updatePackageQty = useCallback(
    (id: string, qty: number) => {
      const safe = Math.max(1, Math.min(50, Math.floor(qty) || 1));
      commit((prev) => ({
        ...prev,
        packageQuantities: { ...prev.packageQuantities, [id]: safe },
      }));
    },
    [commit],
  );

  const resetDraft = useCallback(() => {
    clearBookingDraft();
    setDraft(INITIAL_BOOKING_DRAFT);
  }, []);

  const value = useMemo<BookingDraftContextValue>(
    () => ({
      draft,
      hydrated,
      updateDraft,
      toggleService,
      setSelectedStaffIds,
      toggleSelectedStaffId,
      removeSelectedStaffId,
      togglePackage,
      updatePackageQty,
      resetDraft,
    }),
    [
      draft,
      hydrated,
      updateDraft,
      toggleService,
      setSelectedStaffIds,
      toggleSelectedStaffId,
      removeSelectedStaffId,
      togglePackage,
      updatePackageQty,
      resetDraft,
    ],
  );

  return <BookingDraftContext.Provider value={value}>{children}</BookingDraftContext.Provider>;
}

export function useBookingDraft(): BookingDraftContextValue {
  const ctx = useContext(BookingDraftContext);
  if (!ctx) {
    throw new Error("useBookingDraft must be used inside <BookingDraftProvider>");
  }
  return ctx;
}