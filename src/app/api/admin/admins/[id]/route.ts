
import type { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSuperAdmin } from "@/server/auth/admin-guard";
import { hashPassword } from "@/server/auth/password";
import {
  conflict,
  forbidden,
  notFound,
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

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isPrismaError(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === code
  );
}

/**
 * PATCH /api/admin/admins/[id]
 * Update a normal administrator account.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  return withApiHandler("admin.admins.update", async (req, { requestId }) => {
    assertAllowedOrigin(req.headers);

    const currentAdmin = await requireSuperAdmin(req);
    const { id } = await params;

    if (id === currentAdmin.adminId) {
      throw forbidden("You cannot edit your own account from Admin Management.");
    }

    const existing = await prisma.user.findFirst({
      where: {
        id,
        role: "ADMIN",
      },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!existing) {
      throw notFound("Administrator account not found.");
    }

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
    const updateData: {
      name?: string;
      email?: string;
      isActive?: boolean;
      passwordHash?: string;
      sessionVersion?: { increment: number };
    } = {};

    const fieldErrors: Record<string, string> = {};

    if (data.name !== undefined) {
      if (typeof data.name !== "string" || !data.name.trim() || data.name.trim().length > 120) {
        fieldErrors.name = "Enter a valid name (maximum 120 characters).";
      } else {
        updateData.name = data.name.trim();
      }
    }

    if (data.email !== undefined) {
      if (
        typeof data.email !== "string" ||
        !data.email.trim() ||
        data.email.trim().length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
      ) {
        fieldErrors.email = "Enter a valid email address.";
      } else {
        updateData.email = data.email.trim().toLowerCase();
      }
    }

    if (data.status !== undefined) {
      if (typeof data.status !== "string") {
        fieldErrors.status = "Invalid account status.";
      } else {
        const status = data.status.toUpperCase();

        if (status !== "ACTIVE" && status !== "INACTIVE") {
          fieldErrors.status = "Invalid account status.";
        } else {
          updateData.isActive = status === "ACTIVE";
        }
      }
    }

    let passwordChanged = false;

    if (data.password !== undefined && data.password !== "") {
      if (
        typeof data.password !== "string" ||
        data.password.length < 8 ||
        data.password.length > 200
      ) {
        fieldErrors.password = "Password must contain 8 to 200 characters.";
      } else {
        updateData.passwordHash = await hashPassword(data.password);
        passwordChanged = true;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw validationError(fieldErrors);
    }

    if (Object.keys(updateData).length === 0) {
      throw validationError({
        form: "At least one field must be provided for update.",
      });
    }

    const statusChanged =
      updateData.isActive !== undefined &&
      updateData.isActive !== existing.isActive;

    // Revoke existing sessions when the account is deactivated/reactivated
    // or its password is changed.
    if (statusChanged || passwordChanged) {
      updateData.sessionVersion = { increment: 1 };
    }

    try {
      const updated = await prisma.user.update({
        where: {
          id: existing.id,
        },
        data: updateData,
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
      });

      return jsonSuccess(updated, requestId);
    } catch (error) {
      if (isPrismaError(error, "P2002")) {
        throw conflict("An account with this email address already exists.");
      }

      throw error;
    }
  })(request);
}

/**
 * DELETE /api/admin/admins/[id]
 * Delete a normal administrator account.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  return withApiHandler("admin.admins.delete", async (req, { requestId }) => {
    assertAllowedOrigin(req.headers);

    const currentAdmin = await requireSuperAdmin(req);
    const { id } = await params;

    if (id === currentAdmin.adminId) {
      throw forbidden("You cannot delete your own account.");
    }

    const existing = await prisma.user.findFirst({
      where: {
        id,
        role: "ADMIN",
      },
      select: {
        id: true,
      },
    });

    if (!existing) {
      throw notFound("Administrator account not found.");
    }

    try {
      await prisma.user.delete({
        where: {
          id: existing.id,
        },
      });

      return jsonSuccess(
        { id: existing.id, deleted: true },
        requestId
      );
    } catch (error) {
      // A user may be referenced by existing application/review records.
      if (isPrismaError(error, "P2003")) {
        throw conflict(
          "This administrator is linked to existing records and cannot be deleted. Deactivate the account instead."
        );
      }

      throw error;
    }
  })(request);
}
