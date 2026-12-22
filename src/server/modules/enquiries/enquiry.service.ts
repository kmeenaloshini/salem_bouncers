import { CONSENT_VERSION } from "@/lib/enquiry-constants";
import { idempotencyConflict } from "@/server/lib/errors";
import { sha256Hex } from "@/server/lib/crypto";
import { serializeError, type Logger } from "@/server/lib/logger";
import { dispatchInline } from "@/server/notifications/notification.service";
import { enforcePhoneRateLimit, hashIdentifier } from "@/server/rate-limit/enquiry-rate-limit";
import { DuplicateIdempotencyKeyError } from "./enquiry.errors";
import {
  enquiryRepository,
  type EnquiryReceipt,
  type ExistingEnquiryByKey,
} from "./enquiry.repository";
import { isHoneypotTriggered, parseEnquiryInput, type ParsedEnquiryInput } from "./enquiry.schema";

export interface SubmitContext {
  idempotencyKey: string;
  ipHash: string | null;
  userAgent: string | null;
  log: Logger;
}

export interface PublicReceipt {
  referenceNumber: string;
  submittedAt: Date;
}

export type SubmitOutcome =
  | { kind: "created"; receipt: PublicReceipt }
  | { kind: "replayed"; receipt: PublicReceipt }
  | { kind: "honeypot" };

/**
 * Fingerprint of the *content* of a submission. Used to tell an accidental repeat of the same
 * submission (same key + same content -> return the original result) from a reused key with
 * different content (conflict). It is NOT used to block similar enquiries: two genuine
 * enquiries from the same customer have different idempotency keys and are always accepted.
 */
export function computeFingerprint(input: ParsedEnquiryInput): string {
  return sha256Hex(
    JSON.stringify([input.fullName, input.phone.e164, input.email ?? null, input.message ?? null]),
  );
}

function toReceipt(row: EnquiryReceipt | ExistingEnquiryByKey): PublicReceipt {
  return { referenceNumber: row.referenceNumber, submittedAt: row.submittedAt };
}

function replayOrConflict(existing: ExistingEnquiryByKey, fingerprint: string): SubmitOutcome {
  if (existing.requestFingerprint !== fingerprint) throw idempotencyConflict();
  return { kind: "replayed", receipt: toReceipt(existing) };
}

export const enquiryService = {
  async submit(rawBody: unknown, ctx: SubmitContext): Promise<SubmitOutcome> {
    // 1. Bots that fill the hidden field get a fake "success"; nothing is stored or emailed.
    if (isHoneypotTriggered(rawBody)) {
      ctx.log.warn("honeypot triggered: submission discarded");
      return { kind: "honeypot" };
    }

    // 2. Validate + normalise (throws 422 with per-field messages).
    const input = parseEnquiryInput(rawBody);
    const fingerprint = computeFingerprint(input);

    // 3. Accidental repeat (double click, retry after a lost response)? Return the original.
    const existing = await enquiryRepository.findByIdempotencyKey(ctx.idempotencyKey);
    if (existing) return replayOrConflict(existing, fingerprint);

    // 4. Per-phone-number limit (only for genuinely new submissions).
    await enforcePhoneRateLimit(hashIdentifier("phone", input.phone.e164));

    // 5. Save FIRST. Nothing that happens after this line can lose the enquiry.
    let created: EnquiryReceipt;
    try {
      created = await enquiryRepository.create({
        fullName: input.fullName,
        countryIso: input.phone.countryIso,
        countryCallingCode: input.phone.callingCode,
        mobileNumber: input.phone.nationalNumber,
        normalizedPhone: input.phone.e164,
        email: input.email ?? null,
        message: input.message ?? null,
        consentVersion: CONSENT_VERSION,
        idempotencyKey: ctx.idempotencyKey,
        requestFingerprint: fingerprint,
        ipHash: ctx.ipHash,
        userAgent: ctx.userAgent,
      });
    } catch (error) {
      // Two requests with the same key raced; the loser returns the winner's result.
      if (error instanceof DuplicateIdempotencyKeyError) {
        const winner = await enquiryRepository.findByIdempotencyKey(ctx.idempotencyKey);
        if (winner) return replayOrConflict(winner, fingerprint);
      }
      throw error;
    }

    ctx.log.info("enquiry saved", { enquiryId: created.id, referenceNumber: created.referenceNumber });

    // 6. Best-effort email to the business. Failures are recorded and retried by the job.
    try {
      await dispatchInline(created.id, ctx.log);
    } catch (error) {
      ctx.log.error("inline notification step failed", {
        enquiryId: created.id,
        cause: serializeError(error),
      });
    }

    return { kind: "created", receipt: toReceipt(created) };
  },
};
