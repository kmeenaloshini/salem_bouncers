import { getEnv } from "@/server/config/env";
import { logger, serializeError, type Logger } from "@/server/lib/logger";
import { deleteExpiredBuckets } from "@/server/rate-limit/rate-limiter";
import { getEmailProvider } from "./email/provider-factory";
import {
  buildEnquiryCustomerAcknowledgementEmail,
  buildEnquiryEmail,
} from "./email/templates/enquiry-notification";
import { BUSINESS_PHONE_DISPLAY } from "@/config/site";
import type { EmailProvider } from "./email/email.types";
import { notificationRepository, type ClaimedNotification } from "./notification.repository";
import { computeRetryDelaySeconds, sanitizeErrorForStorage } from "./retry-policy";

export type NotificationOutcome = "sent" | "failed" | "abandoned" | "missing" | "stale";

export interface DispatchSummary {
  providerConfigured: boolean;
  processed: number;
  sent: number;
  failed: number;
  abandoned: number;
  parkedExhausted: number;
  expiredRateLimitBucketsRemoved: number;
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
    status = await notificationRepository.markFailed({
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
    log.error("failed to record notification failure", {
      enquiryId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
      cause: serializeError(dbError),
    });
    return "failed";
  }

  if (status === "STALE") {
    log.warn("notification failure ignored: stale attempt", {
      enquiryId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
    });
    return "stale";
  }

  log.warn("notification attempt failed", {
    enquiryId: claim.id,
    referenceNumber,
    provider: providerName,
    attempt: claim.attempt,
    resultingStatus: status,
    cause: serializeError(error),
  });
  return status === "ABANDONED" ? "abandoned" : "failed";
}

async function processClaim(
  claim: ClaimedNotification,
  provider: EmailProvider,
  log: Logger,
): Promise<NotificationOutcome> {
  const env = getEnv();

  let data;
  try {
    data = await notificationRepository.loadEmailData(claim.id);
  } catch (error) {
    return recordFailureSafely(claim, undefined, provider.name, error, log);
  }

  if (!data) {
    log.warn("notification skipped: enquiry not found", { enquiryId: claim.id });
    return "missing";
  }

  try {
    const email = buildEnquiryEmail(data, env.BUSINESS_NAME);
    const result = await provider.send({
      to: env.BUSINESS_NOTIFICATION_EMAILS ?? [],
      subject: email.subject,
      text: email.text,
      html: email.html,
      replyTo: email.replyTo,
      // Same key on every retry: providers that support it will not deliver duplicates.
      idempotencyKey: `enquiry-${claim.id}`,
    });

    const updated = await notificationRepository.markSent(claim.id, claim.attempt, result.providerMessageId);
    if (!updated) {
      log.warn("notification outcome ignored: stale attempt", {
        enquiryId: claim.id,
        referenceNumber: data.referenceNumber,
        provider: provider.name,
        attempt: claim.attempt,
      });
      return "stale";
    }

    log.info("notification sent", {
      enquiryId: claim.id,
      referenceNumber: data.referenceNumber,
      provider: provider.name,
      attempt: claim.attempt,
    });
    return "sent";
  } catch (error) {
    return recordFailureSafely(claim, data.referenceNumber, provider.name, error, log);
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
    status = await notificationRepository.markCustomerAckFailed({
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
    log.error("failed to record customer enquiry ack failure", {
      enquiryId: claim.id,
      referenceNumber,
      provider: providerName,
      attempt: claim.attempt,
      cause: serializeError(dbError),
    });
    return "failed";
  }

  if (status === "STALE") {
    return "stale";
  }

  log.warn("customer enquiry ack attempt failed", {
    enquiryId: claim.id,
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
    data = await notificationRepository.loadEmailData(claim.id);
  } catch (error) {
    return recordCustomerAckFailureSafely(claim, undefined, provider.name, error, log);
  }

  if (!data || !data.email) {
    return "missing";
  }

  try {
    const email = buildEnquiryCustomerAcknowledgementEmail(
      data,
      env.BUSINESS_NAME,
      BUSINESS_PHONE_DISPLAY,
    );
    const result = await provider.send({
      to: [data.email],
      subject: email.subject,
      text: email.text,
      html: email.html,
      idempotencyKey: `enquiry-customer-ack-${claim.id}`,
    });

    const updated = await notificationRepository.markCustomerAckSent(
      claim.id,
      claim.attempt,
      result.providerMessageId,
    );
    if (!updated) {
      return "stale";
    }

    log.info("customer enquiry ack sent", {
      enquiryId: claim.id,
      referenceNumber: data.referenceNumber,
      provider: provider.name,
      attempt: claim.attempt,
    });
    return "sent";
  } catch (error) {
    return recordCustomerAckFailureSafely(claim, data.referenceNumber, provider.name, error, log);
  }
}

/**
 * Try to deliver the business notification and optional customer acknowledgement for ONE
 * just-created enquiry. Never throws: the enquiry is already saved, and either failure only
 * means the retry job will pick that channel up independently later.
 */
export async function dispatchEnquiryNotification(
  enquiryId: string,
  log: Logger = logger,
): Promise<NotificationOutcome | "not_configured" | "not_due"> {
  try {
    const env = getEnv();
    const provider = getEmailProvider();
    if (!provider) {
      log.warn("email provider not configured: notification stays PENDING", { enquiryId });
      return "not_configured";
    }

    const claim = await notificationRepository.claimNext({
      enquiryId,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    const businessOutcome: NotificationOutcome | "not_due" = claim
      ? await processClaim(claim, provider, log)
      : "not_due";

    const ackClaim = await notificationRepository.claimNextCustomerAck({
      enquiryId,
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (ackClaim) {
      await processCustomerAckClaim(ackClaim, provider, log);
    }

    return businessOutcome;
  } catch (error) {
    log.error("notification dispatch crashed", { enquiryId, cause: serializeError(error) });
    return "failed";
  }
}

/**
 * Called right after an enquiry is saved. Waits at most EMAIL_INLINE_WAIT_MS so the customer is
 * never kept waiting on a slow mail provider; whatever has not finished is covered by the
 * lease + retry job.
 */
export async function dispatchInline(enquiryId: string, log: Logger): Promise<void> {
  const env = getEnv();
  if (!env.EMAIL_SEND_INLINE || env.EMAIL_PROVIDER === "none") return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, env.EMAIL_INLINE_WAIT_MS);
  });

  try {
    await Promise.race([dispatchEnquiryNotification(enquiryId, log).then(() => undefined), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Retry job: delivers anything PENDING/FAILED that is due, re-claims expired leases, parks
 * exhausted notifications and clears old rate-limit buckets. Safe to run concurrently.
 */
export async function dispatchDueNotifications(
  options: { log?: Logger; timeBudgetMs?: number } = {},
): Promise<DispatchSummary> {
  const log = options.log ?? logger;
  const env = getEnv();
  const startedAt = Date.now();
  const timeBudgetMs = options.timeBudgetMs ?? 45_000;

  const summary: DispatchSummary = {
    providerConfigured: false,
    processed: 0,
    sent: 0,
    failed: 0,
    abandoned: 0,
    parkedExhausted: 0,
    expiredRateLimitBucketsRemoved: 0,
  };

  summary.parkedExhausted = await notificationRepository.abandonExhausted(env.EMAIL_MAX_ATTEMPTS);
  summary.expiredRateLimitBucketsRemoved = await deleteExpiredBuckets();

  const customerAckSummary = {
    processed: 0,
    sent: 0,
    failed: 0,
    abandoned: 0,
    parkedExhausted: await notificationRepository.abandonExhaustedCustomerAck(env.EMAIL_MAX_ATTEMPTS),
  };
  summary.customerAck = customerAckSummary;

  const provider = getEmailProvider();
  summary.providerConfigured = provider !== null;
  if (!provider) {
    log.warn("retry job: email provider not configured, nothing delivered");
    return summary;
  }

  while (summary.processed < env.EMAIL_DISPATCH_BATCH_SIZE && Date.now() - startedAt < timeBudgetMs) {
    const claim = await notificationRepository.claimNext({
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!claim) break;

    let outcome: NotificationOutcome;
    try {
      outcome = await processClaim(claim, provider, log);
    } catch (error) {
      log.error("notification claim processing crashed", {
        enquiryId: claim.id,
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

  while (
    customerAckSummary.processed < env.EMAIL_DISPATCH_BATCH_SIZE &&
    Date.now() - startedAt < timeBudgetMs
  ) {
    const ackClaim = await notificationRepository.claimNextCustomerAck({
      maxAttempts: env.EMAIL_MAX_ATTEMPTS,
      lockSeconds: env.EMAIL_LOCK_SECONDS,
    });
    if (!ackClaim) break;

    let outcome: NotificationOutcome;
    try {
      outcome = await processCustomerAckClaim(ackClaim, provider, log);
    } catch (error) {
      log.error("customer enquiry ack processing crashed", {
        enquiryId: ackClaim.id,
        attempt: ackClaim.attempt,
        cause: serializeError(error),
      });
      outcome = "failed";
    }

    customerAckSummary.processed += 1;
    if (outcome === "sent") customerAckSummary.sent += 1;
    else if (outcome === "failed") customerAckSummary.failed += 1;
    else if (outcome === "abandoned") customerAckSummary.abandoned += 1;
  }

  log.info("retry job finished", { ...summary, durationMs: Date.now() - startedAt });
  return summary;
}
