
import "server-only";
import { cookies } from "next/headers";
import { authenticateAdminToken } from "@/server/auth/admin-guard";
import { SESSION_COOKIE } from "@/server/auth/session";

/* Authorization for every /api/admin/* handler.
   Verifies the signed cookie AND that the admin account is active with a matching sessionVersion. */
export async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const profile = await authenticateAdminToken(token);
  return {
    id: profile.adminId,
    email: profile.email,
    name: profile.name,
    role: profile.role,
  };
}
