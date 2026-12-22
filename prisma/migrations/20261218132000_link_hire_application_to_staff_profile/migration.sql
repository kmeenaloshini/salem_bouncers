-- Link Hire Applications to StaffProfile and allow incomplete hire-created draft profiles.
-- Nullable fields (weightKg, specialization, languages, location) remain required for manual
-- creation/activation at the application layer so incomplete hire profiles cannot be activated.

ALTER TABLE "StaffProfile"
  ADD COLUMN "application_id" UUID,
  ADD COLUMN "mobile_number" VARCHAR(20),
  ADD COLUMN "email" VARCHAR(254),
  ALTER COLUMN "weightKg" DROP NOT NULL,
  ALTER COLUMN "specialization" DROP NOT NULL,
  ALTER COLUMN "languages" DROP NOT NULL,
  ALTER COLUMN "location" DROP NOT NULL;

CREATE UNIQUE INDEX "StaffProfile_application_id_key" ON "StaffProfile"("application_id");
CREATE UNIQUE INDEX "StaffProfile_mobile_number_key" ON "StaffProfile"("mobile_number");
CREATE UNIQUE INDEX "StaffProfile_email_key" ON "StaffProfile"("email");

ALTER TABLE "StaffProfile"
  ADD CONSTRAINT "StaffProfile_application_id_fkey"
  FOREIGN KEY ("application_id") REFERENCES "applications"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
