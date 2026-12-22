-- CreateEnum
CREATE TYPE "gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "photo_view_type" AS ENUM ('FRONT', 'RIGHT', 'LEFT', 'BACK');

-- CreateEnum
CREATE TYPE "staff_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL,
    "application_no" SERIAL NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "gender" "gender" NOT NULL,
    "mobile_number" VARCHAR(10) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "age" SMALLINT NOT NULL,
    "address" TEXT NOT NULL,
    "preferred_category" VARCHAR(80) NOT NULL,
    "experience" VARCHAR(40) NOT NULL,
    "experience_years" SMALLINT NOT NULL DEFAULT 0,
    "height_cm" SMALLINT NOT NULL,
    "weight_kg" SMALLINT,
    "additional_details" TEXT,
    "status" "application_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewed_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_photos" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "view_type" "photo_view_type" NOT NULL,
    "storage_path" VARCHAR(500) NOT NULL,
    "mime_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "original_name" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "gender" "gender" NOT NULL,
    "mobile_number" VARCHAR(10) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "experience" VARCHAR(40) NOT NULL,
    "experience_years" SMALLINT NOT NULL DEFAULT 0,
    "height_cm" SMALLINT NOT NULL,
    "weight_kg" SMALLINT,
    "address" TEXT NOT NULL,
    "daily_rate" INTEGER,
    "status" "staff_status" NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "applications_application_no_key" ON "applications"("application_no");

-- CreateIndex
CREATE INDEX "applications_status_created_at_idx" ON "applications"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "applications_mobile_number_idx" ON "applications"("mobile_number");

-- CreateIndex
CREATE INDEX "applications_email_idx" ON "applications"("email");

-- CreateIndex
CREATE UNIQUE INDEX "application_photos_storage_path_key" ON "application_photos"("storage_path");

-- CreateIndex
CREATE UNIQUE INDEX "application_photos_application_id_view_type_key" ON "application_photos"("application_id", "view_type");

-- CreateIndex
CREATE UNIQUE INDEX "staff_application_id_key" ON "staff"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_mobile_number_key" ON "staff"("mobile_number");

-- CreateIndex
CREATE UNIQUE INDEX "staff_email_key" ON "staff"("email");

-- CreateIndex
CREATE INDEX "staff_status_idx" ON "staff"("status");

-- CreateIndex
CREATE INDEX "staff_category_idx" ON "staff"("category");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_photos" ADD CONSTRAINT "application_photos_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
