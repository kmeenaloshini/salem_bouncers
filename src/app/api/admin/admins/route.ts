
import type { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSuperAdmin } from "@/server/auth/admin-guard";
import { hashPassword } from "@/server/auth/password";
import {
  conflict,
  validationError,
} from "@/server/lib/errors";
import {
  jsonSuccess,
  readJsonBody,
  withApiHandler,
} from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function isPrismaError(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === code
  );
}

/**
 * GET /api/admin/admins
 * List all normal administrator accounts.
 */
export async function GET(request: NextRequest) {
  return withApiHandler("admin.admins.list", async (req, { requestId }) => {
    await requireSuperAdmin(req);

    const admins = await prisma.user.findMany({
      where: {
        role: "ADMIN",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return jsonSuccess(admins, requestId);
  })(request);
}

/**
 * POST /api/admin/admins
 * Create a new normal administrator account.
 */
export async function POST(request: NextRequest) {
  return withApiHandler("admin.admins.create", async (req, { requestId }) => {
    assertAllowedOrigin(req.headers);
    await requireSuperAdmin(req);

    const body = await readJsonBody(req, MAX_BODY_BYTES);

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      throw validationError({
        form: "Invalid administrator details.",
      });
    }

    const data = body as Record<string, unknown>;

    const name =
      typeof data.name === "string" ? data.name.trim() : "";

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const password =
      typeof data.password === "string" ? data.password : "";

    const status =
      typeof data.status === "string"
        ? data.status.toUpperCase()
        : "ACTIVE";

    const fieldErrors: Record<string, string> = {};

    if (!name || name.length > 120) {
      fieldErrors.name = "Name is required and must be within 120 characters.";
    }

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      fieldErrors.email = "Enter a valid email address.";
    }

    if (password.length < 8 || password.length > 200) {
      fieldErrors.password = "Password must contain 8 to 200 characters.";
    }

    if (status !== "ACTIVE" && status !== "INACTIVE") {
      fieldErrors.status = "Invalid account status.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw validationError(fieldErrors);
    }

    const passwordHash = await hashPassword(password);

    try {
      const created = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "ADMIN",
          isActive: status === "ACTIVE",
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      return jsonSuccess(created, requestId, { status: 201 });
    } catch (error) {
      if (isPrismaError(error, "P2002")) {
        throw conflict("An account with this email address already exists.");
      }

      throw error;
    }
  })(request);
}
