import { sha256Hex } from "@/server/lib/crypto";
import { idempotencyConflict, notFound } from "@/server/lib/errors";
import { serializeError, type Logger } from "@/server/lib/logger";
import { dispatchBookingInline } from "@/server/notifications/booking-notification.service";
import { isHoneypotTriggered } from "@/server/modules/enquiries/enquiry.schema";
import {
  enforceBookingPhoneRateLimit,
  enforceBookingTrackRateLimit,
  hashBookingIdentifier,
} from "@/server/rate-limit/booking-rate-limit";
import type { BookingCatalogData, BookingTrackingData } from "@/types/booking-api";
import type { BookingModelValue, BookingStatusValue } from "@/lib/booking-constants";
import { DuplicateBookingIdempotencyKeyError } from "./booking.errors";
import {
  bookingRepository,
  type BookingReceipt,
  type ExistingBookingByKey,
} from "./booking.repository";
import {
  parseBookingInput,
  parseBookingTrackInput,
  type CatalogFilterQuery,
  type ParsedBookingInput,
} from "./booking.schema";

export interface BookingSubmitContext {
  idempotencyKey: string;
  ipHash: string | null;
  userAgent: string | null;
  log: Logger;
}

export interface BookingTrackContext {
  ipHash: string | null;
  log: Logger;
}

export interface PublicBookingReceipt {
  referenceNumber: string;
  bookingModel: BookingModelValue;
  status: BookingStatusValue;
  submittedAt: Date;
}

export type BookingSubmitOutcome =
  | { kind: "created"; receipt: PublicBookingReceipt }
  | { kind: "replayed"; receipt: PublicBookingReceipt }
  | { kind: "honeypot" };

export function computeBookingFingerprint(input: ParsedBookingInput): string {
  return sha256Hex(
    JSON.stringify([
      input.fullName,
      input.phone.e164,
      input.email,
      input.bookingModel,
      input.eventType,
      input.eventDate,
      input.endDate ?? null,
      input.startTime,
      input.duration,
      input.venue,
      input.staffCount,
      [...input.serviceSlugs].sort(),
      [...input.selectedStaffIds].sort(),
      [...input.selectedPackages].sort((a, b) => a.packageId.localeCompare(b.packageId)),
      input.notes ?? null,
    ]),
  );
}

function toReceipt(row: BookingReceipt | ExistingBookingByKey): PublicBookingReceipt {
  return {
    referenceNumber: row.referenceNumber,
    bookingModel: row.bookingModel,
    status: row.status,
    submittedAt: row.submittedAt,
  };
}

function replayOrConflict(existing: ExistingBookingByKey, fingerprint: string): BookingSubmitOutcome {
  if (existing.requestFingerprint !== fingerprint) throw idempotencyConflict();
  return { kind: "replayed", receipt: toReceipt(existing) };
}

function toIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const bookingService = {
  async getCatalog(filters: CatalogFilterQuery = {}): Promise<BookingCatalogData> {
    return bookingRepository.getCatalog(filters);
  },

  async submit(rawBody: unknown, ctx: BookingSubmitContext): Promise<BookingSubmitOutcome> {
    if (isHoneypotTriggered(rawBody)) {
      ctx.log.warn("booking honeypot triggered: submission discarded");
      return { kind: "honeypot" };
    }

    const input = parseBookingInput(rawBody);
    const fingerprint = computeBookingFingerprint(input);

    const existing = await bookingRepository.findByIdempotencyKey(ctx.idempotencyKey);
    if (existing) return replayOrConflict(existing, fingerprint);

    await enforceBookingPhoneRateLimit(hashBookingIdentifier("phone", input.phone.e164));

    let created: BookingReceipt;
    try {
      created = await bookingRepository.create({
        bookingModel: input.bookingModel,
        fullName: input.fullName,
        countryIso: input.phone.countryIso,
        countryCallingCode: input.phone.callingCode,
        mobileNumber: input.phone.nationalNumber,
        normalizedPhone: input.phone.e164,
        email: input.email,
        eventType: input.eventType,
        eventDate: new Date(`${input.eventDate}T00:00:00.000Z`),
        endDate: input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : null,
        startTime: input.startTime,
        durationLabel: input.duration,
        venue: input.venue,
        staffCount: input.staffCount,
        serviceSlugs: input.serviceSlugs,
        selectedStaffIds: input.selectedStaffIds,
        selectedPackages: input.selectedPackages,
        notes: input.notes ?? null,
        idempotencyKey: ctx.idempotencyKey,
        requestFingerprint: fingerprint,
        ipHash: ctx.ipHash,
        userAgent: ctx.userAgent,
      });
    } catch (error) {
      if (error instanceof DuplicateBookingIdempotencyKeyError) {
        const winner = await bookingRepository.findByIdempotencyKey(ctx.idempotencyKey);
        if (winner) return replayOrConflict(winner, fingerprint);
      }
      throw error;
    }

    ctx.log.info("booking saved", {
      bookingId: created.id,
      referenceNumber: created.referenceNumber,
      bookingModel: created.bookingModel,
    });

    try {
      await dispatchBookingInline(created.id, ctx.log);
    } catch (error) {
      ctx.log.error("inline booking notification step failed", {
        bookingId: created.id,
        cause: serializeError(error),
      });
    }

    return { kind: "created", receipt: toReceipt(created) };
  },

  async track(rawBody: unknown, ctx: BookingTrackContext): Promise<BookingTrackingData> {
    const input = parseBookingTrackInput(rawBody);
    await enforceBookingTrackRateLimit(ctx.ipHash, input.referenceNumber);

    const row = await bookingRepository.findForTracking(input.referenceNumber, input.email);
    if (!row) {
      // Uniform error: never reveal whether the reference number exists without a matching email.
      throw notFound("No booking matched that reference number and email address.");
    }

    const APPROVED_TRACKING_STATUSES = new Set(["CONFIRMED", "STAFF_ASSIGNED", "COMPLETED"]);
    const revealSelectedStaff = APPROVED_TRACKING_STATUSES.has(row.status);

    ctx.log.info("booking tracked", { referenceNumber: row.referenceNumber, status: row.status });

    return {
      referenceNumber: row.referenceNumber,
      bookingModel: row.bookingModel,
      status: row.status,
      statusUpdatedAt: row.statusUpdatedAt.toISOString(),
      submittedAt: row.submittedAt.toISOString(),
      eventType: row.eventType,
      eventDate: toIsoDateOnly(row.eventDate),
      endDate: row.endDate ? toIsoDateOnly(row.endDate) : null,
      startTime: row.startTime,
      durationLabel: row.durationLabel,
      venue: row.venue,
      staffCount: row.staffCount,
      services: row.services.map((s) => s.serviceNameSnapshot),
      selectedStaff: revealSelectedStaff
        ? row.staffSelections.map((s) => ({
            displayName: s.staffNameSnapshot,
            consultancyPriceInr: s.consultancyPriceSnapshot,
          }))
        : [],
      selectedPackages: row.packageSelections.map((p) => ({
        name: p.packageNameSnapshot,
        quantity: p.quantity,
        unitPriceInr: p.unitPriceInrSnapshot,
      })),
      statusHistory: row.statusHistory.map((h) => ({
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  },
};
