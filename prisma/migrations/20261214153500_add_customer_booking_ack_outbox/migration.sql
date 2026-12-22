-- Add independent customer booking acknowledgement outbox columns on Booking
ALTER TABLE "Booking"
  ADD COLUMN "customerAckStatus" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "customerAckAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "customerAckLastAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckNextAttemptAt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "customerAckLockedUntil" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckSentAt" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckLastError" VARCHAR(500),
  ADD COLUMN "customerAckProviderMessageId" VARCHAR(200);

-- Mark all pre-existing booking records as ABANDONED for customer acknowledgement
-- so historical bookings are not retroactively emailed on future retry runs.
UPDATE "Booking"
SET
  "customerAckStatus" = 'ABANDONED'::"NotificationStatus",
  "customerAckNextAttemptAt" = NULL,
  "customerAckLastError" = 'Skipped: historical booking created prior to customer acknowledgement outbox'
WHERE "customerAckStatus" = 'PENDING'::"NotificationStatus";

-- Index for efficient customer acknowledgement outbox claiming
CREATE INDEX "Booking_customerAckStatus_customerAckNextAttemptAt_idx"
  ON "Booking"("customerAckStatus", "customerAckNextAttemptAt");
