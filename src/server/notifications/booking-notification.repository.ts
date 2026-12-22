import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { BookingEmailData } from "./email/templates/booking-notification";
import type { ClaimedNotification, ClaimOptions } from "./notification.repository";

export const bookingNotificationRepository = {
  async claimNext(options: ClaimOptions & { bookingId?: string }): Promise<ClaimedNotification | null> {
    const onlyThisBooking = options.bookingId
      ? Prisma.sql`AND "id" = ${options.bookingId}::uuid`
      : Prisma.empty;

    const rows = await prisma.$queryRaw<{ id: string; attempt: number }[]>(Prisma.sql`
      UPDATE "Booking" SET
        "notificationStatus" = 'PROCESSING'::"NotificationStatus",
        "notificationLockedUntil" = now() + (${options.lockSeconds}::int * interval '1 second'),
        "notificationAttempts" = "notificationAttempts" + 1,
        "notificationLastAttemptAt" = now(),
        "updatedAt" = now()
      WHERE "id" = (
        SELECT "id" FROM "Booking"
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
          ${onlyThisBooking}
        ORDER BY "submittedAt" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "notificationAttempts"::int AS "attempt"
    `);

    return rows[0] ?? null;
  },

  async loadEmailData(id: string): Promise<BookingEmailData | null> {
    const row = await prisma.booking.findUnique({
      where: { id },
      select: {
        referenceNumber: true,
        bookingModel: true,
        fullName: true,
        normalizedPhone: true,
        email: true,
        eventType: true,
        eventDate: true,
        endDate: true,
        startTime: true,
        durationLabel: true,
        venue: true,
        staffCount: true,
        notes: true,
        submittedAt: true,
        services: { select: { serviceNameSnapshot: true } },
        staffSelections: { select: { staffNameSnapshot: true } },
        packageSelections: { select: { packageNameSnapshot: true, quantity: true } },
      },
    });
    if (!row) return null;

    return {
      referenceNumber: row.referenceNumber,
      bookingModel: row.bookingModel,
      fullName: row.fullName,
      normalizedPhone: row.normalizedPhone,
      email: row.email,
      eventType: row.eventType,
      eventDate: row.eventDate,
      endDate: row.endDate,
      startTime: row.startTime,
      durationLabel: row.durationLabel,
      venue: row.venue,
      staffCount: row.staffCount,
      notes: row.notes,
      submittedAt: row.submittedAt,
      services: row.services.map((s) => s.serviceNameSnapshot),
      selectedStaff: row.staffSelections.map((s) => s.staffNameSnapshot),
      selectedPackages: row.packageSelections.map((p) => ({
        name: p.packageNameSnapshot,
        quantity: p.quantity,
      })),
    };
  },

  async markSent(id: string, attempt: number, providerMessageId: string | undefined): Promise<boolean> {
    const result = await prisma.booking.updateMany({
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
        UPDATE "Booking" SET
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
      UPDATE "Booking" SET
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

  async abandonExhausted(maxAttempts: number): Promise<number> {
    return prisma.$executeRaw`
      UPDATE "Booking" SET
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

  async claimNextCustomerAck(options: ClaimOptions & { bookingId?: string }): Promise<ClaimedNotification | null> {
    const onlyThisBooking = options.bookingId
      ? Prisma.sql`AND "id" = ${options.bookingId}::uuid`
      : Prisma.empty;

    const rows = await prisma.$queryRaw<{ id: string; attempt: number }[]>(Prisma.sql`
      UPDATE "Booking" SET
        "customerAckStatus" = 'PROCESSING'::"NotificationStatus",
        "customerAckLockedUntil" = now() + (${options.lockSeconds}::int * interval '1 second'),
        "customerAckAttempts" = "customerAckAttempts" + 1,
        "customerAckLastAttemptAt" = now(),
        "updatedAt" = now()
      WHERE "id" = (
        SELECT "id" FROM "Booking"
        WHERE "customerAckAttempts" < ${options.maxAttempts}::int
          AND NULLIF(BTRIM("email"), '') IS NOT NULL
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
          ${onlyThisBooking}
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
    const result = await prisma.booking.updateMany({
      where: {
        id,
        customerAckStatus: "PROCESSING",
        customerAckAttempts: attempt,
      },
      data: {
        customerAckStatus: "SENT",
        customerAckSentAt: new Date(),
        customerAckNextAttemptAt: null,
        customerAckLockedUntil: null,
        customerAckLastError: null,
        customerAckProviderMessageId: providerMessageId?.slice(0, 200) ?? null,
      },
    });
    return result.count > 0;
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
        UPDATE "Booking" SET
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
      UPDATE "Booking" SET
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

  async abandonExhaustedCustomerAcks(maxAttempts: number): Promise<number> {
    return prisma.$executeRaw`
      UPDATE "Booking" SET
        "customerAckStatus" = 'ABANDONED'::"NotificationStatus",
        "customerAckNextAttemptAt" = NULL,
        "customerAckLockedUntil" = NULL,
        "customerAckLastError" = COALESCE("customerAckLastError", 'Retry limit reached'),
        "updatedAt" = now()
      WHERE "customerAckAttempts" >= ${maxAttempts}::int
        AND (
          "customerAckStatus" IN ('PENDING'::"NotificationStatus", 'FAILED'::"NotificationStatus")
          OR (
            "customerAckStatus" = 'PROCESSING'::"NotificationStatus"
            AND "customerAckLockedUntil" < now()
          )
        )`;
  },
};
