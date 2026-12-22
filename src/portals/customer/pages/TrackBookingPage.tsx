"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BOOKING_STATUS_LABELS, type BookingStatusValue } from "@/lib/booking-constants";
import { BookingApiError, trackBooking } from "@/lib/api/booking-client";
import type { BookingTrackingData } from "@/types/booking-api";
import { inr } from "@/utils/format";

const BOOKING_REF_PATTERN = /^SB-BKG-[0-9]{6,}$/;

export default function TrackBookingPage() {
  const [referenceNumber, setReferenceNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<BookingTrackingData | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) setReferenceNumber(ref.toUpperCase());
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setResult(null);

    const normalizedRef = referenceNumber.trim().toUpperCase();
    const trimmedEmail = email.trim();
    const clientErrors: Record<string, string> = {};

    if (!normalizedRef) {
      clientErrors.referenceNumber = "Booking reference is required.";
    } else if (!BOOKING_REF_PATTERN.test(normalizedRef)) {
      clientErrors.referenceNumber = "Enter a valid booking reference (e.g. SB-BKG-001001).";
    }

    if (!trimmedEmail) {
      clientErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      clientErrors.email = "Enter a valid email address.";
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError("Please correct the highlighted fields and try again.");
      return;
    }

    setLoading(true);
    try {
      const data = await trackBooking({
        referenceNumber: normalizedRef,
        email: trimmedEmail,
      });
      setResult(data);
    } catch (err) {
      if (err instanceof BookingApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.fieldErrors._form ?? err.message);
      } else {
        setError("Could not look up booking. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">Track Your Booking</h1>
      <p className="mt-2 text-sm text-stone-600">
        Enter both your booking reference number and the email address used when submitting your booking.
      </p>

      <form onSubmit={handleSubmit} noValidate className="card mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="track-ref" className="label">
            Booking reference
          </label>
          <input
            id="track-ref"
            type="text"
            required
            placeholder="SB-BKG-001001"
            value={referenceNumber}
            aria-invalid={Boolean(fieldErrors.referenceNumber) || undefined}
            aria-describedby={
              fieldErrors.referenceNumber ? "track-ref-hint track-ref-error" : "track-ref-hint"
            }
            onChange={(e) => {
              setReferenceNumber(e.target.value);
              if (fieldErrors.referenceNumber) {
                setFieldErrors(({ referenceNumber: _removed, ...rest }) => rest);
              }
            }}
            className={`input font-mono uppercase ${
              fieldErrors.referenceNumber ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""
            }`}
          />
          <p id="track-ref-hint" className="mt-1 text-xs text-stone-500">
            Expected format: <span className="font-mono">SB-BKG-001001</span>
          </p>
          {fieldErrors.referenceNumber && (
            <p id="track-ref-error" className="mt-1 text-xs text-red-600">
              {fieldErrors.referenceNumber}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="track-email" className="label">
            Email address
          </label>
          <input
            id="track-email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            aria-describedby={fieldErrors.email ? "track-email-error" : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors(({ email: _removed, ...rest }) => rest);
              }
            }}
            className={`input ${
              fieldErrors.email ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""
            }`}
          />
          {fieldErrors.email && (
            <p id="track-email-error" className="mt-1 text-xs text-red-600">
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={loading} className="btn">
            {loading ? "Checking…" : "Check booking status"}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {result && (
        <div className="card mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <p className="text-xs text-stone-500">Booking reference</p>
              <p className="font-mono text-xl font-bold">{result.referenceNumber}</p>
            </div>
            <div className="text-right">
              <span className="inline-block rounded-full bg-brand px-3 py-1 text-xs font-bold text-neutral-900">
                {BOOKING_STATUS_LABELS[result.status as BookingStatusValue] ?? result.status}
              </span>
              <p className="mt-1 text-xs text-stone-500">
                Last updated: {new Date(result.statusUpdatedAt).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-stone-50 p-3">
              <span className="block text-xs text-stone-500">Booking model</span>
              <span className="font-semibold">
                {result.bookingModel === "CONSULTANCY" ? "Consultancy" : "Package"}
              </span>
            </div>
            <div className="rounded-lg bg-stone-50 p-3">
              <span className="block text-xs text-stone-500">Event</span>
              <span className="font-semibold">{result.eventType}</span>
            </div>
            <div className="rounded-lg bg-stone-50 p-3">
              <span className="block text-xs text-stone-500">Date & time</span>
              <span className="font-semibold">
                {result.eventDate}
                {result.endDate ? ` to ${result.endDate}` : ""} · {result.startTime} ({result.durationLabel})
              </span>
            </div>
            <div className="rounded-lg bg-stone-50 p-3">
              <span className="block text-xs text-stone-500">Venue & staff count</span>
              <span className="font-semibold">
                {result.venue} · {result.staffCount} staff
              </span>
            </div>
          </div>

          <div className="text-sm">
            <h3 className="font-bold">Requested services</h3>
            <p className="mt-1 text-stone-700">{result.services.join(", ")}</p>
          </div>

          {result.bookingModel === "CONSULTANCY" && (
            <div className="text-sm">
              <h3 className="font-bold">Selected staff</h3>
              {result.status !== "CONFIRMED" &&
              result.status !== "STAFF_ASSIGNED" &&
              result.status !== "COMPLETED" ? (
                <p className="mt-1 text-stone-500">
                  Assigned staff details will be visible once your booking is confirmed by our team.
                </p>
              ) : result.selectedStaff.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-stone-700">
                  {result.selectedStaff.map((s) => (
                    <li key={s.displayName}>
                      {s.displayName}
                      {s.consultancyPriceInr ? ` (${inr(s.consultancyPriceInr)})` : ""}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-stone-500">No specific staff selected; Salem Bouncers will assign suitable staff.</p>
              )}
            </div>
          )}

          {result.bookingModel === "PACKAGE" && (
            <div className="text-sm">
              <h3 className="font-bold">Selected packages</h3>
              <ul className="mt-1 list-disc pl-5 text-stone-700">
                {result.selectedPackages.map((p) => (
                  <li key={p.name}>
                    {p.name} × {p.quantity} ({inr(p.unitPriceInr)} each)
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t pt-4">
            <h3 className="text-sm font-bold">Status history</h3>
            <ul className="mt-2 space-y-2 text-xs">
              {result.statusHistory.map((h, i) => (
                <li key={`${h.createdAt}-${i}`} className="flex items-start justify-between gap-3 rounded bg-stone-50 p-2">
                  <div>
                    <span className="font-semibold">
                      {BOOKING_STATUS_LABELS[h.toStatus as BookingStatusValue] ?? h.toStatus}
                    </span>
                    {h.note && <p className="text-stone-600">{h.note}</p>}
                  </div>
                  <span className="whitespace-nowrap text-stone-500">
                    {new Date(h.createdAt).toLocaleString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
