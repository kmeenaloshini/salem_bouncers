import type { UserRole } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { forbidden, unauthorized } from "@/server/lib/errors";
import { extractCookieValue, SESSION_COOKIE, verifySession } from "@/server/auth/session";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Authenticated administrator identity returned by `requireAdmin`.
 */
export interface AdminIdentity {
  adminId: string;
  label?: string;
  email?: string;
  name?: string;
  role?: UserRole;
}

export interface AuthenticatedAdminProfile {
  adminId: string;
  label: string;
  email: string;
  name: string;
  role: UserRole;
}

/**
 * Verifies a raw session cookie value against the signed JWT AND the database user record.
 * Throws 401 (`unauthorized`) for missing, invalid, expired, revoked, or inactive sessions,
 * and 403 (`forbidden`) when the authenticated user lacks ADMIN privileges.
 */
export async function authenticateAdminToken(
  token: string | null | undefined,
): Promise<AuthenticatedAdminProfile> {
  if (!token) {
    throw unauthorized();
  }

  const session = await verifySession(token);
  if (!session || !UUID_PATTERN.test(session.sub)) {
    throw unauthorized();
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      sessionVersion: true,
    },
  });

  if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) {
    throw unauthorized("Your session is no longer valid. Please sign in again.");
  }

  const isAdminRole =
  user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  if (!isAdminRole) {
    throw forbidden("Administrator privileges are required.");
  }

  if (session.role !== user.role) {
    throw unauthorized("Your role has changed. Please sign in again.");
  }

  return {
    adminId: user.id,
    label: user.name,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

/**
 * Centralized fail-closed authentication guard for all `/api/admin/**` and `/api/auth/me` routes.
 */
export async function requireAdmin(request: Request): Promise<AdminIdentity> {
  const token = extractCookieValue(request.headers.get("cookie"), SESSION_COOKIE);
  return authenticateAdminToken(token);
}

/**
 * Allows only SUPER_ADMIN users to manage administrator accounts.
 */
export async function requireSuperAdmin(
  request: Request
): Promise<AdminIdentity> {
  const admin = await requireAdmin(request);

  if (admin.role !== "SUPER_ADMIN") {
    throw forbidden(
      "Only Super Admin can manage administrator accounts."
    );
  }

  return admin;
}
/**
 * Batch-resolves `User.name` for any UUID values in `rawIds` in a single query.
 */
export async function loadAdminNamesMap(
  rawIds: Iterable<string | null | undefined>,
): Promise<Record<string, string>> {
  const uuids = new Set<string>();
  for (const id of rawIds) {
    if (id && UUID_PATTERN.test(id)) {
      uuids.add(id);
    }
  }
  if (uuids.size === 0) return {};

  const users = await prisma.user.findMany({
    where: { id: { in: [...uuids] } },
    select: { id: true, name: true },
  });

  const map: Record<string, string> = {};
  for (const u of users) {
    map[u.id] = u.name;
  }
  return map;
}

/**
 * Converts a stored audit identifier (`recordedBy`, `changedBy`, etc.) into a safe display name.
 * Preserves non-UUID labels (e.g. "customer") and never exposes a raw UUID.
 */
export function formatAdminDisplayName(
  rawId: string | null | undefined,
  namesById: Record<string, string>,
  fallback = "Admin",
): string {
  if (!rawId) return fallback;
  const resolved = namesById[rawId];
  if (resolved && resolved.trim()) return resolved.trim();
  return UUID_PATTERN.test(rawId) ? fallback : rawId;
}
