-- AlterTable
ALTER TABLE "StaffProfile" ADD COLUMN "description" VARCHAR(1000);

-- CreateTable
CREATE TABLE "StaffService" (
    "staffProfileId" UUID NOT NULL,
    "serviceId" UUID NOT NULL,

    CONSTRAINT "StaffService_pkey" PRIMARY KEY ("staffProfileId","serviceId")
);

-- CreateTable
CREATE TABLE "StaffPhoto" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "staffProfileId" UUID NOT NULL,
    "mimeType" VARCHAR(64) NOT NULL,
    "data" BYTEA NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackageIncludedStaff" (
    "packageId" UUID NOT NULL,
    "staffProfileId" UUID NOT NULL,

    CONSTRAINT "PackageIncludedStaff_pkey" PRIMARY KEY ("packageId","staffProfileId")
);

-- CreateIndex
CREATE INDEX "StaffPhoto_staffProfileId_createdAt_idx" ON "StaffPhoto"("staffProfileId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "StaffService" ADD CONSTRAINT "StaffService_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffService" ADD CONSTRAINT "StaffService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffPhoto" ADD CONSTRAINT "StaffPhoto_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageIncludedStaff" ADD CONSTRAINT "PackageIncludedStaff_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ServicePackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageIncludedStaff" ADD CONSTRAINT "PackageIncludedStaff_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
