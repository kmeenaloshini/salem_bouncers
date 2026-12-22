import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { EnquiryEmailData } from "./email/templates/enquiry-notification";

/**
 * Durable outbox operations. The notification state lives on the Enquiry row, and every
 * transition is a single SQL statement, so it is safe with many instances running at once.
 *
 * Lifecycle:  PENDING -> PROCESSING -> SENT
 *                            |-> FAILED (retry scheduled) -> PROCESSING -> ...
 *                            |-> ABANDONED (attempt limit reached)
 *
 * A PROCESSING row carries a lease (notificationLockedUntil). If a worker dies mid-send, the
 * lease expires and another worker picks the row up again. Delivery is therefore at-least-once.
 */

export interface ClaimedNotification {
  id: string;
  attempt: number;
}

export interface ClaimOptions {
  maxAttempts: number;
  lockSeconds: number;
  /** Claim this specific enquiry only (used right after it is created). */
  enquiryId?: string;
}

export const notificationRepository = {
  async claimNext(options: ClaimOptions): Promise<ClaimedNotification | null> {
    const onlyThisEnquiry = options.enquiryId
      ? Prisma.sql`AND "id" = ${options.enquiryId}::uuid`
      : Prisma.empty;

    const rows = await prisma.$queryRaw<{ id: string; attempt: number }[]>(Prisma.sql`
      UPDATE "Enquiry" SET
        "notificationStatus" = 'PROCESSING'::"NotificationStatus",
        "notificationLockedUntil" = now() + (${options.lockSeconds}::int * interval '1 second'),
        "notificationAttempts" = "notificationAttempts" + 1,
        "notificationLastAttemptAt" = now(),
        "updatedAt" = now()
      WHERE "id" = (
        SELECT "id" FROM "Enquiry"
        WHERE "notificationAttempts" < ${options.maxAttempts}::int
          AND (
            (
              "notificationStatus" IN ('PENDING'::"NotificationStatus", 'FAILED'::"NotificationStatus")
              AND "notificationNextAttemptAt" <= now()
            )
            OR (
              "notificationStatus" = 'PROCESSING'::"NotificationStatus"
              AND "notificationLockedUntil" < now()
            )
          )
          ${onlyThisEnquiry}
        ORDER BY "submittedAt" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "notificationAttempts"::int AS "attempt"
    `);

    return rows[0] ?? null;
  },

  async loadEmailData(id: string): Promise<EnquiryEmailData | null> {
    return prisma.enquiry.findUnique({
      where: { id },
      select: {
        referenceNumber: true,
        fullName: true,
        normalizedPhone: true,
        email: true,
        message: true,
        submittedAt: true,
      },
    });
  },

  async markSent(id: string, attempt: number, providerMessageId: string | undefined): Promise<boolean> {
    const result = await prisma.enquiry.updateMany({
      where: {
        id,
        notificationStatus: "PROCESSING",
        notificationAttempts: attempt,
      },
      data: {
        notificationStatus: "SENT",
        notificationSentAt: new Date(),
        notificationNextAttemptAt: null,
        notificationLockedUntil: null,
        notificationLastError: null,
        notificationProviderMessageId: providerMessageId?.slice(0, 200) ?? null,
      },
    });
    return result.count > 0;
  },

  /**
   * Record a failed attempt. If the attempt limit is reached the notification becomes ABANDONED
   * (needs a human / future admin "resend"); otherwise a retry is scheduled using DB time.
   * Returns "STALE" if a newer attempt has already claimed the row.
   */
  async markFailed(params: {
    id: string;
    attempt: number;
    maxAttempts: number;
    retryDelaySeconds: number;
    error: string;
  }): Promise<"FAILED" | "ABANDONED" | "STALE"> {
    const abandon = params.attempt >= params.maxAttempts;
    const error = params.error.slice(0, 500);

    if (abandon) {
      const updated = await prisma.$executeRaw`
        UPDATE "Enquiry" SET
          "notificationStatus" = 'ABANDONED'::"NotificationStatus",
          "notificationNextAttemptAt" = NULL,
          "notificationLockedUntil" = NULL,
          "notificationLastError" = ${error},
          "updatedAt" = now()
        WHERE "id" = ${params.id}::uuid
          AND "notificationStatus" = 'PROCESSING'::"NotificationStatus"
          AND "notificationAttempts" = ${params.attempt}::int`;
      return updated > 0 ? "ABANDONED" : "STALE";
    }

    const updated = await prisma.$executeRaw`
      UPDATE "Enquiry" SET
        "notificationStatus" = 'FAILED'::"NotificationStatus",
        "notificationNextAttemptAt" = now() + (${params.retryDelaySeconds}::int * interval '1 second'),
        "notificationLockedUntil" = NULL,
        "notificationLastError" = ${error},
        "updatedAt" = now()
      WHERE "id" = ${params.id}::uuid
        AND "notificationStatus" = 'PROCESSING'::"NotificationStatus"
        AND "notificationAttempts" = ${params.attempt}::int`;
    return updated > 0 ? "FAILED" : "STALE";
  },

  /** Rows whose attempts are exhausted (e.g. a worker kept crashing) are parked as ABANDONED. */
  async abandonExhausted(maxAttempts: number): Promise<number> {
    return prisma.$executeRaw`
      UPDATE "Enquiry" SET
        "notificationStatus" = 'ABANDONED'::"NotificationStatus",
        "notificationNextAttemptAt" = NULL,
        "notificationLockedUntil" = NULL,
        "notificationLastError" = COALESCE("notificationLastError", 'Retry limit reached'),
        "updatedAt" = now()
      WHERE "notificationAttempts" >= ${maxAttempts}::int
        AND (
          "notificationStatus" IN ('PENDING'::"NotificationStatus", 'FAILED'::"NotificationStatus")
          OR (
            "notificationStatus" = 'PROCESSING'::"NotificationStatus"
            AND "notificationLockedUntil" < now()
          )
        )`;
  },

  async claimNextCustomerAck(options: ClaimOptions): Promise<ClaimedNotification | null> {
    const onlyThisEnquiry = options.enquiryId
      ? Prisma.sql`AND "id" = ${options.enquiryId}::uuid`
      : Prisma.empty;

    const rows = await prisma.$queryRaw<{ id: string; attempt: number }[]>(Prisma.sql`
      UPDATE "Enquiry" SET
        "customerAckStatus" = 'PROCESSING'::"NotificationStatus",
        "customerAckLockedUntil" = now() + (${options.lockSeconds}::int * interval '1 second'),
        "customerAckAttempts" = "customerAckAttempts" + 1,
        "customerAckLastAttemptAt" = now(),
        "updatedAt" = now()
      WHERE "id" = (
        SELECT "id" FROM "Enquiry"
        WHERE "email" IS NOT NULL
          AND btrim("email") <> ''
          AND "customerAckAttempts" < ${options.maxAttempts}::int
          AND (
            (
              "customerAckStatus" IN ('PENDING'::"NotificationStatus", 'FAILED'::"NotificationStatus")
              AND "customerAckNextAttemptAt" <= now()
            )
            OR (
              "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
              AND "customerAckLockedUntil" < now()
            )
          )
          ${onlyThisEnquiry}
        ORDER BY "submittedAt" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "customerAckAttempts"::int AS "attempt"
    `);

    return rows[0] ?? null;
  },

  async markCustomerAckSent(
    id: string,
    attempt: number,
    providerMessageId: string | undefined,
  ): Promise<boolean> {
    const providerId = providerMessageId?.slice(0, 200) ?? null;
    const updated = await prisma.$executeRaw`
      UPDATE "Enquiry" SET
        "customerAckStatus" = 'SENT'::"NotificationStatus",
        "customerAckSentAt" = now(),
        "customerAckNextAttemptAt" = NULL,
        "customerAckLockedUntil" = NULL,
        "customerAckLastError" = NULL,
        "customerAckProviderMessageId" = ${providerId},
        "updatedAt" = now()
      WHERE "id" = ${id}::uuid
        AND "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
        AND "customerAckAttempts" = ${attempt}::int`;
    return updated > 0;
  },

  async markCustomerAckFailed(params: {
    id: string;
    attempt: number;
    maxAttempts: number;
    retryDelaySeconds: number;
    error: string;
  }): Promise<"FAILED" | "ABANDONED" | "STALE"> {
    const abandon = params.attempt >= params.maxAttempts;
    const error = params.error.slice(0, 500);

    if (abandon) {
      const updated = await prisma.$executeRaw`
        UPDATE "Enquiry" SET
          "customerAckStatus" = 'ABANDONED'::"NotificationStatus",
          "customerAckNextAttemptAt" = NULL,
          "customerAckLockedUntil" = NULL,
          "customerAckLastError" = ${error},
          "updatedAt" = now()
        WHERE "id" = ${params.id}::uuid
          AND "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
          AND "customerAckAttempts" = ${params.attempt}::int`;
      return updated > 0 ? "ABANDONED" : "STALE";
    }

    const updated = await prisma.$executeRaw`
      UPDATE "Enquiry" SET
        "customerAckStatus" = 'FAILED'::"NotificationStatus",
        "customerAckNextAttemptAt" = now() + (${params.retryDelaySeconds}::int * interval '1 second'),
        "customerAckLockedUntil" = NULL,
        "customerAckLastError" = ${error},
        "updatedAt" = now()
      WHERE "id" = ${params.id}::uuid
        AND "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
        AND "customerAckAttempts" = ${params.attempt}::int`;
    return updated > 0 ? "FAILED" : "STALE";
  },

  async abandonExhaustedCustomerAck(maxAttempts: number): Promise<number> {
    return prisma.$executeRaw`
      UPDATE "Enquiry" SET
        "customerAckStatus" = 'ABANDONED'::"NotificationStatus",
        "customerAckNextAttemptAt" = NULL,
        "customerAckLockedUntil" = NULL,
        "customerAckLastError" = COALESCE("customerAckLastError", 'Retry limit reached'),
        "updatedAt" = now()
      WHERE "email" IS NOT NULL
        AND btrim("email") <> ''
        AND "customerAckAttempts" >= ${maxAttempts}::int
        AND (
          "customerAckStatus" IN ('PENDING'::"NotificationStatus", 'FAILED'::"NotificationStatus")
          OR (
            "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
            AND "customerAckLockedUntil" < now()
          )
        )`;
  },
};
