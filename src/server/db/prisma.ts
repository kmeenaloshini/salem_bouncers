import { PrismaClient } from "@prisma/client";

/**
 * One PrismaClient per server process. In development, Next.js hot-reloads modules, so the
 * instance is kept on globalThis to avoid exhausting database connections.
 *
 * Prisma's own console logging is disabled on purpose: its error output can contain the data
 * of the failing query. Errors are logged through our redacting logger instead.
 */
const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.__prisma ??
  new PrismaClient({
    errorFormat: "minimal",
    log: [],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__prisma = prisma;
}
