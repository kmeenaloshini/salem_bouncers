import { getEnv, type Env } from "@/server/config/env";
import { logger, serializeError, type Logger } from "@/server/lib/logger";
import { bookingNotificationRepository } from "./booking-notification.repository";
import type { EmailProvider } from "./email/email.types";
import { getEmailProvider } from "./email/provider-factory";
import {
  buildBookingCustomerAcknowledgementEmail,
  buildBookingEmail,
} from "./email/templates/booking-notification";
import type { ClaimedNotification } from "./notification.repository";
import type { NotificationOutcome } from "./notification.service";
import { computeRetryDelaySeconds, sanitizeErrorForStorage } from "./retry-policy";

export interface BookingDispatchSummary {
  providerConfigured: boolean;
  processed: number;
  sent: number;
  failed: number;
  abandoned: number;
  parkedExhausted: number;
  customerAck?: {
    processed: number;
    sent: number;
    failed: number;
    abandoned: number;
    parkedExhausted: number;
  };
}

async function recordFailureSafely(
  claim: ClaimedNotification,
  referenceNumber: string | undefined,
  providerName: string,
  error: unknown,
  log: Logger,
): Promise<NotificationOutcome> {
  const env = getEnv();
  const detail = sanitizeErrorForStorage(error instanceof Error ? error.message : "Unknown email error");

  let status: "FAILED" | "ABANDONED" | "STALE";
  try {
    status = await bookingNotificationRepository.markFailed({
      id: claim.id,
      attempt: claim.attempt,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      retryDelaySeconds: computeRetryDelaySeconds(
        claim.attempt,
        env.EMAIL_RETRY_BASE_SECONDS,
        env.EMAIL_RETRY_MAX_SECONDS,
      ),
      error: detail,
    });
  } catch (dbError) {
    log.error("failed to record booking notification failure", {
      bookingId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
      cause: serializeError(dbError),
    });
    return "failed";
  }

  if (status === "STALE") {
    log.warn("booking notification failure ignored: stale attempt", {
      bookingId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
    });
    return "stale";
  }

  log.warn("booking notification attempt failed", {
    bookingId: claim.id,
    referenceNumber,
    provider: providerName,
    attempt: claim.attempt,
    resultingStatus: status,
    cause: serializeError(error),
  });
  return status === "ABANDONED" ? "abandoned" : "failed";
}

export function resolveBookingTrackingUrl(env: Pick<Env, "APP_BASE_URL" | "ALLOWED_ORIGINS">): string {
  const baseUrl = env.APP_BASE_URL ?? env.ALLOWED_ORIGINS?.[0];
  return baseUrl ? `${baseUrl}/customer/track` : "/customer/track";
}

async function processClaim(
  claim: ClaimedNotification,
  provider: EmailProvider,
  log: Logger,
): Promise<NotificationOutcome> {
  const env = getEnv();

  let data;
  try {
    data = await bookingNotificationRepository.loadEmailData(claim.id);
  } catch (error) {
    return recordFailureSafely(claim, undefined, provider.name, error, log);
  }

  if (!data) {
    log.warn("booking notification skipped: booking not found", { bookingId: claim.id });
    return "missing";
  }

  try {
    const email = buildBookingEmail(data, env.BUSINESS_NAME);
    const result = await provider.send({
      to: env.BUSINESS_NOTIFICATION_EMAILS ?? [],
      subject: email.subject,
      text: email.text,
      html: email.html,
      replyTo: email.replyTo,
      idempotencyKey: `booking-${claim.id}`,
    });

    const updated = await bookingNotificationRepository.markSent(
      claim.id,
      claim.attempt,
      result?.providerMessageId,
    );
    if (!updated) {
      log.warn("booking notification outcome ignored: stale attempt", {
        bookingId: claim.id,
        referenceNumber: data.referenceNumber,
        provider: provider.name,
        attempt: claim.attempt,
      });
      return "stale";
    }

    log.info("booking notification sent", {
      bookingId: claim.id,
      referenceNumber: data.referenceNumber,
      provider: provider.name,
      attempt: claim.attempt,
    });
    return "sent";
  } catch (error) {
    return recordFailureSafely(claim, data.referenceNumber, provider.name, error, log);
  }
}

export async function dispatchBookingNotification(
  bookingId: string,
  log: Logger = logger,
): Promise<NotificationOutcome | "not_configured" | "not_due"> {
  try {
    const env = getEnv();
    const provider = getEmailProvider();
    if (!provider) {
      log.warn("email provider not configured: booking notification stays PENDING", { bookingId });
      return "not_configured";
    }

    const claim = await bookingNotificationRepository.claimNext({
      bookingId,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!claim) return "not_due";

    return await processClaim(claim, provider, log);
  } catch (error) {
    log.error("booking notification dispatch crashed", { bookingId, cause: serializeError(error) });
    return "failed";
  }
}

async function recordCustomerAckFailureSafely(
  claim: ClaimedNotification,
  referenceNumber: string | undefined,
  providerName: string,
  error: unknown,
  log: Logger,
): Promise<NotificationOutcome> {
  const env = getEnv();
  const detail = sanitizeErrorForStorage(error instanceof Error ? error.message : "Unknown email error");

  let status: "FAILED" | "ABANDONED" | "STALE";
  try {
    status = await bookingNotificationRepository.markCustomerAckFailed({
      id: claim.id,
      attempt: claim.attempt,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      retryDelaySeconds: computeRetryDelaySeconds(
        claim.attempt,
        env.EMAIL_RETRY_BASE_SECONDS,
        env.EMAIL_RETRY_MAX_SECONDS,
      ),
      error: detail,
    });
  } catch (dbError) {
    log.error("failed to record customer booking acknowledgement failure", {
      bookingId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
      cause: serializeError(dbError),
    });
    return "failed";
  }

  if (status === "STALE") {
    log.warn("customer booking acknowledgement failure ignored: stale attempt", {
      bookingId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
    });
    return "stale";
  }

  log.warn("customer booking acknowledgement attempt failed", {
    bookingId: claim.id,
    referenceNumber,
    provider: providerName,
    attempt: claim.attempt,
    resultingStatus: status,
    cause: serializeError(error),
  });
  return status === "ABANDONED" ? "abandoned" : "failed";
}

async function processCustomerAckClaim(
  claim: ClaimedNotification,
  provider: EmailProvider,
  log: Logger,
): Promise<NotificationOutcome> {
  const env = getEnv();

  let data;
  try {
    data = await bookingNotificationRepository.loadEmailData(claim.id);
  } catch (error) {
    return recordCustomerAckFailureSafely(claim, undefined, provider.name, error, log);
  }

  if (!data) {
    log.warn("customer booking acknowledgement skipped: booking not found", { bookingId: claim.id });
    return "missing";
  }

  const customerEmail = data.email?.trim();
  if (!customerEmail) {
    await bookingNotificationRepository.markCustomerAckSent(claim.id, claim.attempt, undefined);
    return "missing";
  }

  try {
    const trackingUrl = resolveBookingTrackingUrl(env);
    const ack = buildBookingCustomerAcknowledgementEmail(data, trackingUrl);
    const result = await provider.send({
      to: [customerEmail],
      subject: ack.subject,
      text: ack.text,
      html: ack.html,
      idempotencyKey: `booking-ack-${claim.id}`,
    });

    const updated = await bookingNotificationRepository.markCustomerAckSent(
      claim.id,
      claim.attempt,
      result?.providerMessageId,
    );
    if (!updated) {
      log.warn("customer booking acknowledgement outcome ignored: stale attempt", {
        bookingId: claim.id,
        referenceNumber: data.referenceNumber,
        provider: provider.name,
        attempt: claim.attempt,
      });
      return "stale";
    }

    log.info("customer booking acknowledgement sent", {
      bookingId: claim.id,
      referenceNumber: data.referenceNumber,
      provider: provider.name,
      attempt: claim.attempt,
    });
    return "sent";
  } catch (error) {
    return recordCustomerAckFailureSafely(claim, data.referenceNumber, provider.name, error, log);
  }
}

export async function dispatchBookingCustomerAck(
  bookingId: string,
  log: Logger = logger,
): Promise<NotificationOutcome | "not_configured" | "not_due"> {
  try {
    const env = getEnv();
    const provider = getEmailProvider();
    if (!provider) {
      log.warn("email provider not configured: customer booking acknowledgement stays PENDING", { bookingId });
      return "not_configured";
    }

    const claim = await bookingNotificationRepository.claimNextCustomerAck({
      bookingId,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!claim) return "not_due";

    return await processCustomerAckClaim(claim, provider, log);
  } catch (error) {
    log.error("customer booking acknowledgement dispatch crashed", { bookingId, cause: serializeError(error) });
    return "failed";
  }
}

export async function dispatchBookingInline(bookingId: string, log: Logger): Promise<void> {
  const env = getEnv();
  if (!env.EMAIL_SEND_INLINE || env.EMAIL_PROVIDER === "none") return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, env.EMAIL_INLINE_WAIT_MS);
  });

  try {
    await Promise.race([
      Promise.allSettled([dispatchBookingNotification(bookingId, log), dispatchBookingCustomerAck(bookingId, log)]).then(
        () => undefined,
      ),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function dispatchDueBookingNotifications(
  options: { log?: Logger; timeBudgetMs?: number } = {},
): Promise<BookingDispatchSummary> {
  const log = options.log ?? logger;
  const env = getEnv();
  const startedAt = Date.now();
  const timeBudgetMs = options.timeBudgetMs ?? 20_000;

  const customerAckSummary = {
    processed: 0,
    sent: 0,
    failed: 0,
    abandoned: 0,
    parkedExhausted: 0,
  };

  const summary: BookingDispatchSummary = {
    providerConfigured: false,
    processed: 0,
    sent: 0,
    failed: 0,
    abandoned: 0,
    parkedExhausted: 0,
    customerAck: customerAckSummary,
  };

  summary.parkedExhausted = await bookingNotificationRepository.abandonExhausted(env.EMAIL_MAX_ATTEMPTS);
  customerAckSummary.parkedExhausted = await bookingNotificationRepository.abandonExhaustedCustomerAcks(
    env.EMAIL_MAX_ATTEMPTS,
  );

  const provider = getEmailProvider();
  summary.providerConfigured = provider !== null;
  if (!provider) return summary;

  while (summary.processed < env.EMAIL_DISPATCH_BATCH_SIZE && Date.now() - startedAt < timeBudgetMs) {
    const claim = await bookingNotificationRepository.claimNext({
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!claim) break;

    let outcome: NotificationOutcome;
    try {
      outcome = await processClaim(claim, provider, log);
    } catch (error) {
      log.error("booking notification claim processing crashed", {
        bookingId: claim.id,
        attempt: claim.attempt,
        cause: serializeError(error),
      });
      outcome = "failed";
    }

    summary.processed += 1;
    if (outcome === "sent") summary.sent += 1;
    else if (outcome === "failed") summary.failed += 1;
    else if (outcome === "abandoned") summary.abandoned += 1;
  }

  while (customerAckSummary.processed < env.EMAIL_DISPATCH_BATCH_SIZE && Date.now() - startedAt < timeBudgetMs) {
    const claim = await bookingNotificationRepository.claimNextCustomerAck({
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!claim) break;

    let outcome: NotificationOutcome;
    try {
      outcome = await processCustomerAckClaim(claim, provider, log);
    } catch (error) {
      log.error("customer booking acknowledgement claim processing crashed", {
        bookingId: claim.id,
        attempt: claim.attempt,
        cause: serializeError(error),
      });
      outcome = "failed";
    }

    customerAckSummary.processed += 1;
    if (outcome === "sent") customerAckSummary.sent += 1;
    else if (outcome === "failed") customerAckSummary.failed += 1;
    else if (outcome === "abandoned") customerAckSummary.abandoned += 1;
  }

  return summary;
}
