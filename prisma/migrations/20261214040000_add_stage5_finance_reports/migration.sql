-- CreateEnum
CREATE TYPE "FinancePaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'UPI', 'CARD', 'CHEQUE', 'OTHER');

-- AlterTable
ALTER TABLE "Booking"
  ADD COLUMN "establishedReceivableInr" INTEGER,
  ADD COLUMN "establishedReceivableAt" TIMESTAMPTZ(3),
  ADD COLUMN "establishedReceivableBy" VARCHAR(100),
  ADD COLUMN "establishedReceivableNotes" VARCHAR(500);

-- AlterTable
ALTER TABLE "BookingPayment"
  ADD COLUMN "recordedBy" VARCHAR(100),
  ADD COLUMN "idempotencyKey" VARCHAR(64),
  ADD COLUMN "reversedAt" TIMESTAMPTZ(3),
  ADD COLUMN "reversedBy" VARCHAR(100),
  ADD COLUMN "reversalReason" VARCHAR(500);

-- CreateTable
CREATE TABLE "StaffPaymentObligation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "staffProfileId" UUID NOT NULL,
    "bookingId" UUID,
    "amountInr" INTEGER NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "dueDate" DATE,
    "createdBy" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StaffPaymentObligation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffPayment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "obligationId" UUID NOT NULL,
    "staffProfileId" UUID NOT NULL,
    "amountInr" INTEGER NOT NULL,
    "paymentMethod" "FinancePaymentMethod" NOT NULL,
    "referenceCode" VARCHAR(100),
    "paidAt" TIMESTAMPTZ(3) NOT NULL,
    "notes" VARCHAR(500),
    "recordedBy" VARCHAR(100) NOT NULL,
    "idempotencyKey" VARCHAR(64),
    "reversedAt" TIMESTAMPTZ(3),
    "reversedBy" VARCHAR(100),
    "reversalReason" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionSetting" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "percentage" DECIMAL(5,2) NOT NULL,
    "notes" VARCHAR(500),
    "changedBy" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionRecord" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "staffProfileId" UUID NOT NULL,
    "bookingId" UUID,
    "earningBasisInr" INTEGER NOT NULL,
    "commissionPercent" DECIMAL(5,2) NOT NULL,
    "commissionAmountInr" INTEGER NOT NULL,
    "notes" VARCHAR(500),
    "recordedBy" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionPayment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "commissionRecordId" UUID NOT NULL,
    "amountInr" INTEGER NOT NULL,
    "paymentMethod" "FinancePaymentMethod" NOT NULL,
    "referenceCode" VARCHAR(100),
    "paidAt" TIMESTAMPTZ(3) NOT NULL,
    "notes" VARCHAR(500),
    "recordedBy" VARCHAR(100) NOT NULL,
    "idempotencyKey" VARCHAR(64),
    "reversedAt" TIMESTAMPTZ(3),
    "reversedBy" VARCHAR(100),
    "reversalReason" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BookingPayment_idempotencyKey_key" ON "BookingPayment"("idempotencyKey");
CREATE INDEX "BookingPayment_bookingId_reversedAt_paidAt_idx" ON "BookingPayment"("bookingId", "reversedAt", "paidAt");

-- CreateIndex
CREATE INDEX "StaffPaymentObligation_staffProfileId_createdAt_idx" ON "StaffPaymentObligation"("staffProfileId", "createdAt" DESC);
CREATE INDEX "StaffPaymentObligation_bookingId_idx" ON "StaffPaymentObligation"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffPayment_idempotencyKey_key" ON "StaffPayment"("idempotencyKey");
CREATE INDEX "StaffPayment_obligationId_reversedAt_paidAt_idx" ON "StaffPayment"("obligationId", "reversedAt", "paidAt");
CREATE INDEX "StaffPayment_staffProfileId_reversedAt_paidAt_idx" ON "StaffPayment"("staffProfileId", "reversedAt", "paidAt");

-- CreateIndex
CREATE INDEX "CommissionSetting_createdAt_idx" ON "CommissionSetting"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "CommissionRecord_staffProfileId_createdAt_idx" ON "CommissionRecord"("staffProfileId", "createdAt" DESC);
CREATE INDEX "CommissionRecord_bookingId_idx" ON "CommissionRecord"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionPayment_idempotencyKey_key" ON "CommissionPayment"("idempotencyKey");
CREATE INDEX "CommissionPayment_commissionRecordId_reversedAt_paidAt_idx" ON "CommissionPayment"("commissionRecordId", "reversedAt", "paidAt");

-- AddForeignKey
ALTER TABLE "StaffPaymentObligation" ADD CONSTRAINT "StaffPaymentObligation_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPaymentObligation" ADD CONSTRAINT "StaffPaymentObligation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffPayment" ADD CONSTRAINT "StaffPayment_obligationId_fkey" FOREIGN KEY ("obligationId") REFERENCES "StaffPaymentObligation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPayment" ADD CONSTRAINT "StaffPayment_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionRecord" ADD CONSTRAINT "CommissionRecord_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommissionRecord" ADD CONSTRAINT "CommissionRecord_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionPayment" ADD CONSTRAINT "CommissionPayment_commissionRecordId_fkey" FOREIGN KEY ("commissionRecordId") REFERENCES "CommissionRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
