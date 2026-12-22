-- Add independent customer acknowledgement email outbox columns to Enquiry.
ALTER TABLE "Enquiry"
  ADD COLUMN "customerAckStatus" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "customerAckAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "customerAckLastAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckNextAttemptAt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "customerAckLockedUntil" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckSentAt" TIMESTAMPTZ(3),
  ADD COLUMN "customerAckLastError" VARCHAR(500),
  ADD COLUMN "customerAckProviderMessageId" VARCHAR(200);

CREATE INDEX "Enquiry_customerAckStatus_customerAckNextAttemptAt_idx"
  ON "Enquiry"("customerAckStatus", "customerAckNextAttemptAt");
