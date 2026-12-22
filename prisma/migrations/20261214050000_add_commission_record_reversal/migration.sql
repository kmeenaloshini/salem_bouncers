-- AlterTable
ALTER TABLE "CommissionRecord"
  ADD COLUMN "reversedAt" TIMESTAMPTZ(3),
  ADD COLUMN "reversedBy" VARCHAR(100),
  ADD COLUMN "reversalReason" VARCHAR(500);

-- CreateIndex
CREATE INDEX "CommissionRecord_reversedAt_createdAt_idx" ON "CommissionRecord"("reversedAt", "createdAt" DESC);
