-- Salem Bouncers – Phase 1 initial migration (Contact Us enquiries)
-- Requires PostgreSQL 13+ (gen_random_uuid()).

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'CONTACTED', 'RESOLVED', 'CLOSED', 'SPAM');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'ABANDONED');

-- Concurrency-safe source of human-readable reference numbers.
-- nextval() is atomic across all connections and server instances, so two
-- simultaneous submissions can never receive the same number (gaps are possible and harmless).
-- This sequence is not modelled in schema.prisma on purpose.
CREATE SEQUENCE "enquiry_reference_seq" AS BIGINT START WITH 1001 INCREMENT BY 1 MINVALUE 1 NO CYCLE;

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "referenceNumber" VARCHAR(32) NOT NULL,
    "fullName" VARCHAR(100) NOT NULL,
    "countryIso" CHAR(2) NOT NULL,
    "countryCallingCode" VARCHAR(6) NOT NULL,
    "mobileNumber" VARCHAR(25) NOT NULL,
    "normalizedPhone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(254),
    "message" VARCHAR(2000),
    "consentGiven" BOOLEAN NOT NULL,
    "consentGivenAt" TIMESTAMPTZ(3) NOT NULL,
    "consentVersion" VARCHAR(32) NOT NULL,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "statusUpdatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notificationStatus" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "notificationAttempts" INTEGER NOT NULL DEFAULT 0,
    "notificationLastAttemptAt" TIMESTAMPTZ(3),
    "notificationNextAttemptAt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "notificationLockedUntil" TIMESTAMPTZ(3),
    "notificationSentAt" TIMESTAMPTZ(3),
    "notificationLastError" VARCHAR(500),
    "notificationProviderMessageId" VARCHAR(200),
    "idempotencyKey" VARCHAR(64) NOT NULL,
    "requestFingerprint" CHAR(64) NOT NULL,
    "ipHash" CHAR(64),
    "userAgent" VARCHAR(255),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" VARCHAR(128) NOT NULL,
    "count" INTEGER NOT NULL,
    "windowStart" TIMESTAMPTZ(3) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_referenceNumber_key" ON "Enquiry"("referenceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_idempotencyKey_key" ON "Enquiry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Enquiry_status_submittedAt_idx" ON "Enquiry"("status", "submittedAt" DESC);

-- CreateIndex
CREATE INDEX "Enquiry_submittedAt_idx" ON "Enquiry"("submittedAt" DESC);

-- CreateIndex
CREATE INDEX "Enquiry_normalizedPhone_submittedAt_idx" ON "Enquiry"("normalizedPhone", "submittedAt" DESC);

-- CreateIndex
CREATE INDEX "Enquiry_email_idx" ON "Enquiry"("email");

-- CreateIndex
CREATE INDEX "Enquiry_notificationStatus_notificationNextAttemptAt_idx" ON "Enquiry"("notificationStatus", "notificationNextAttemptAt");

-- CreateIndex
CREATE INDEX "RateLimitBucket_expiresAt_idx" ON "RateLimitBucket"("expiresAt");

-- Data-integrity constraints (enforced by the database even if application code is bypassed).
-- Prisma does not model CHECK constraints; they are intentionally kept in this SQL file.
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_consent_required_chk" CHECK ("consentGiven" = true);
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_fullName_not_blank_chk" CHECK (char_length(btrim("fullName")) >= 2);
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_referenceNumber_format_chk" CHECK ("referenceNumber" ~ '^SB-ENQ-[0-9]{6,}$');
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_normalizedPhone_e164_chk" CHECK ("normalizedPhone" ~ '^\+[1-9][0-9]{6,14}$');
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_countryCallingCode_format_chk" CHECK ("countryCallingCode" ~ '^\+[0-9]{1,4}$');
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_countryIso_format_chk" CHECK ("countryIso" ~ '^[A-Z]{2}$');
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_email_format_chk" CHECK ("email" IS NULL OR "email" ~ '^[^@[:space:]]+@[^@[:space:]]+$');
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_notificationAttempts_nonneg_chk" CHECK ("notificationAttempts" >= 0);
ALTER TABLE "RateLimitBucket" ADD CONSTRAINT "RateLimitBucket_count_nonneg_chk" CHECK ("count" >= 0);
