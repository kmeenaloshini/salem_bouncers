/**
 * Delegates to the production-safe, insert-only initial catalogue provisioning script.
 * Run via: `npm run db:seed:initial` (compatible with Node >= 20.0.0).
 */
import { PrismaClient } from "@prisma/client";
import { seedInitialData } from "../scripts/seed-initial-data.mjs";

const prisma = new PrismaClient();

seedInitialData(prisma)
  .then((summary) => {
    console.log("Initial catalogue provisioning complete:", JSON.stringify(summary));
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
