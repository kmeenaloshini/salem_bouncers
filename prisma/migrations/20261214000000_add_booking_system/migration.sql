-- Salem Bouncers – Customer Booking System migration
-- Adds catalog (Service, StaffProfile, ServicePackage), Booking, selections,
-- status history, and future assignment/payment tables without altering Enquiry.

CREATE TYPE "BookingModel" AS ENUM ('CONSULTANCY', 'PACKAGE');

CREATE TYPE "BookingStatus" AS ENUM (
  'PENDING',
  'UNDER_REVIEW',
  'QUOTATION_SHARED',
  'CONFIRMED',
  'STAFF_ASSIGNED',
  'COMPLETED',
  'CANCELLED'
);

-- Concurrency-safe sequence for human-readable booking references (SB-BKG-001001, ...).
CREATE SEQUENCE "booking_reference_seq" AS BIGINT START WITH 1001 INCREMENT BY 1 MINVALUE 1 NO CYCLE;

CREATE TABLE "Service" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" VARCHAR(64) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "icon" VARCHAR(16) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StaffProfile" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(64) NOT NULL,
  "displayName" VARCHAR(100) NOT NULL,
  "photoUrl" VARCHAR(500),
  "serviceCategory" VARCHAR(100) NOT NULL,
  "gender" VARCHAR(20) NOT NULL,
  "heightCm" INTEGER NOT NULL,
  "weightKg" INTEGER NOT NULL,
  "experienceYears" INTEGER NOT NULL,
  "specialization" VARCHAR(150) NOT NULL,
  "languages" VARCHAR(200) NOT NULL,
  "location" VARCHAR(120) NOT NULL,
  "consultancyPriceInr" INTEGER,
  "isAvailableForConsultancy" BOOLEAN NOT NULL DEFAULT true,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "internalSalaryInr" INTEGER,
  "commissionPercentOverride" DECIMAL(5,2),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServicePackage" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(64) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "priceInr" INTEGER NOT NULL,
  "includedStaffCount" INTEGER NOT NULL,
  "durationLabel" VARCHAR(100) NOT NULL,
  "conditions" VARCHAR(500),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ServicePackage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PackageIncludedService" (
  "packageId" UUID NOT NULL,
  "serviceId" UUID NOT NULL,
  CONSTRAINT "PackageIncludedService_pkey" PRIMARY KEY ("packageId", "serviceId")
);

CREATE TABLE "Booking" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "referenceNumber" VARCHAR(32) NOT NULL,
  "bookingModel" "BookingModel" NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
  "statusUpdatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fullName" VARCHAR(100) NOT NULL,
  "countryIso" CHAR(2) NOT NULL,
  "countryCallingCode" VARCHAR(6) NOT NULL,
  "mobileNumber" VARCHAR(25) NOT NULL,
  "normalizedPhone" VARCHAR(20) NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "eventType" VARCHAR(100) NOT NULL,
  "eventDate" DATE NOT NULL,
  "endDate" DATE,
  "startTime" VARCHAR(20) NOT NULL,
  "durationLabel" VARCHAR(60) NOT NULL,
  "venue" VARCHAR(300) NOT NULL,
  "staffCount" INTEGER NOT NULL,
  "notes" VARCHAR(2000),
  "quotedAmountInr" INTEGER,
  "quotationNotes" VARCHAR(1000),
  "commissionPercent" DECIMAL(5,2),
  "commissionAmountInr" INTEGER,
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
  "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingService" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "serviceId" UUID NOT NULL,
  "serviceNameSnapshot" VARCHAR(100) NOT NULL,
  CONSTRAINT "BookingService_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingStaffSelection" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "staffProfileId" UUID NOT NULL,
  "staffNameSnapshot" VARCHAR(100) NOT NULL,
  "consultancyPriceSnapshot" INTEGER,
  CONSTRAINT "BookingStaffSelection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingPackageSelection" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "packageId" UUID NOT NULL,
  "packageNameSnapshot" VARCHAR(100) NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unitPriceInrSnapshot" INTEGER NOT NULL,
  CONSTRAINT "BookingPackageSelection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingStatusHistory" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "fromStatus" "BookingStatus",
  "toStatus" "BookingStatus" NOT NULL,
  "note" VARCHAR(500),
  "changedBy" VARCHAR(100) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingStatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingAssignment" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "staffProfileId" UUID NOT NULL,
  "assignedBy" VARCHAR(100) NOT NULL,
  "notes" VARCHAR(500),
  "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingPayment" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bookingId" UUID NOT NULL,
  "amountInr" INTEGER NOT NULL,
  "paymentMethod" VARCHAR(50) NOT NULL,
  "paymentStatus" VARCHAR(30) NOT NULL,
  "referenceCode" VARCHAR(100),
  "paidAt" TIMESTAMPTZ(3),
  "notes" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingPayment_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "Service_slug_key" ON "Service"("slug");
CREATE INDEX "Service_isActive_sortOrder_idx" ON "Service"("isActive", "sortOrder");

CREATE UNIQUE INDEX "StaffProfile_code_key" ON "StaffProfile"("code");
CREATE INDEX "StaffProfile_isActive_isAvailableForConsultancy_idx" ON "StaffProfile"("isActive", "isAvailableForConsultancy");

CREATE UNIQUE INDEX "ServicePackage_code_key" ON "ServicePackage"("code");
CREATE INDEX "ServicePackage_isActive_sortOrder_idx" ON "ServicePackage"("isActive", "sortOrder");

CREATE UNIQUE INDEX "Booking_referenceNumber_key" ON "Booking"("referenceNumber");
CREATE UNIQUE INDEX "Booking_idempotencyKey_key" ON "Booking"("idempotencyKey");
CREATE INDEX "Booking_status_submittedAt_idx" ON "Booking"("status", "submittedAt" DESC);
CREATE INDEX "Booking_submittedAt_idx" ON "Booking"("submittedAt" DESC);
CREATE INDEX "Booking_referenceNumber_email_idx" ON "Booking"("referenceNumber", "email");
CREATE INDEX "Booking_normalizedPhone_submittedAt_idx" ON "Booking"("normalizedPhone", "submittedAt" DESC);
CREATE INDEX "Booking_notificationStatus_notificationNextAttemptAt_idx" ON "Booking"("notificationStatus", "notificationNextAttemptAt");

CREATE UNIQUE INDEX "BookingService_bookingId_serviceId_key" ON "BookingService"("bookingId", "serviceId");
CREATE UNIQUE INDEX "BookingStaffSelection_bookingId_staffProfileId_key" ON "BookingStaffSelection"("bookingId", "staffProfileId");
CREATE UNIQUE INDEX "BookingPackageSelection_bookingId_packageId_key" ON "BookingPackageSelection"("bookingId", "packageId");
CREATE INDEX "BookingStatusHistory_bookingId_createdAt_idx" ON "BookingStatusHistory"("bookingId", "createdAt");
CREATE UNIQUE INDEX "BookingAssignment_bookingId_staffProfileId_key" ON "BookingAssignment"("bookingId", "staffProfileId");
CREATE INDEX "BookingPayment_bookingId_createdAt_idx" ON "BookingPayment"("bookingId", "createdAt");

-- Foreign Keys
ALTER TABLE "PackageIncludedService" ADD CONSTRAINT "PackageIncludedService_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ServicePackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PackageIncludedService" ADD CONSTRAINT "PackageIncludedService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingService" ADD CONSTRAINT "BookingService_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingService" ADD CONSTRAINT "BookingService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingStaffSelection" ADD CONSTRAINT "BookingStaffSelection_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingStaffSelection" ADD CONSTRAINT "BookingStaffSelection_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingPackageSelection" ADD CONSTRAINT "BookingPackageSelection_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingPackageSelection" ADD CONSTRAINT "BookingPackageSelection_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ServicePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingStatusHistory" ADD CONSTRAINT "BookingStatusHistory_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingAssignment" ADD CONSTRAINT "BookingAssignment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingAssignment" ADD CONSTRAINT "BookingAssignment_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingPayment" ADD CONSTRAINT "BookingPayment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data integrity constraints
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_fullName_not_blank_chk" CHECK (char_length(btrim("fullName")) >= 2);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_referenceNumber_format_chk" CHECK ("referenceNumber" ~ '^SB-BKG-[0-9]{6,}$');
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_normalizedPhone_e164_chk" CHECK ("normalizedPhone" ~ '^\+[1-9][0-9]{6,14}$');
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_countryCallingCode_format_chk" CHECK ("countryCallingCode" ~ '^\+[0-9]{1,4}$');
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_countryIso_format_chk" CHECK ("countryIso" ~ '^[A-Z]{2}$');
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_email_format_chk" CHECK ("email" ~ '^[^@[:space:]]+@[^@[:space:]]+$');
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_staffCount_pos_chk" CHECK ("staffCount" >= 1);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_endDate_valid_chk" CHECK ("endDate" IS NULL OR "endDate" >= "eventDate");
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_notificationAttempts_nonneg_chk" CHECK ("notificationAttempts" >= 0);
ALTER TABLE "BookingPackageSelection" ADD CONSTRAINT "BookingPackageSelection_quantity_pos_chk" CHECK ("quantity" >= 1);
