-- CreateExtension
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'REPLACED', 'CANCELLED');

-- DropIndex
DROP INDEX IF EXISTS "BookingAssignment_bookingId_staffProfileId_key";

-- AlterTable
ALTER TABLE "BookingAssignment"
  ADD COLUMN "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "eventStartAt" TIMESTAMPTZ(3),
  ADD COLUMN "eventEndAt" TIMESTAMPTZ(3),
  ADD COLUMN "replacedByAssignmentId" UUID,
  ADD COLUMN "replacedAt" TIMESTAMPTZ(3),
  ADD COLUMN "replacementReason" VARCHAR(500),
  ADD COLUMN "replacedBy" VARCHAR(100);

-- CreateTable
CREATE TABLE "StaffUnavailability" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "staffProfileId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "endDate" DATE,
    "isFullDay" BOOLEAN NOT NULL DEFAULT false,
    "startTime" VARCHAR(10),
    "endTime" VARCHAR(10),
    "startAt" TIMESTAMPTZ(3) NOT NULL,
    "endAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" VARCHAR(500),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" VARCHAR(100) NOT NULL,
    "cancelledBy" VARCHAR(100),
    "cancelledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StaffUnavailability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingAssignment_bookingId_status_assignedAt_idx" ON "BookingAssignment"("bookingId", "status", "assignedAt");

-- CreateIndex
CREATE INDEX "BookingAssignment_staffProfileId_status_eventStartAt_eventEndAt_idx" ON "BookingAssignment"("staffProfileId", "status", "eventStartAt", "eventEndAt");

-- Partial unique index: prevent duplicate active assignments of the same staff member to the same booking
CREATE UNIQUE INDEX "BookingAssignment_active_booking_staff_key" ON "BookingAssignment"("bookingId", "staffProfileId") WHERE "status" = 'ACTIVE';

-- Exclusion constraint: prevent overlapping active assignments for the same staff member at the database level
ALTER TABLE "BookingAssignment"
  ADD CONSTRAINT "BookingAssignment_no_overlap_excl"
  EXCLUDE USING gist (
    "staffProfileId" WITH =,
    tstzrange("eventStartAt", "eventEndAt", '[)') WITH &&
  )
  WHERE ("status" = 'ACTIVE' AND "eventStartAt" IS NOT NULL AND "eventEndAt" IS NOT NULL);

-- CreateIndex
CREATE INDEX "StaffUnavailability_staffProfileId_isActive_startAt_endAt_idx" ON "StaffUnavailability"("staffProfileId", "isActive", "startAt", "endAt");

-- CreateIndex
CREATE INDEX "StaffUnavailability_isActive_startAt_idx" ON "StaffUnavailability"("isActive", "startAt");

-- AddForeignKey
ALTER TABLE "StaffUnavailability" ADD CONSTRAINT "StaffUnavailability_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
