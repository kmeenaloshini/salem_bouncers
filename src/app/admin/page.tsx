import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authenticateAdminToken } from "@/server/auth/admin-guard";
import { SESSION_COOKIE } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminIndex() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    try {
      await authenticateAdminToken(token);
      redirect("/admin/dashboard");
    } catch {
      // Fall through to login redirect.
    }
  }

  redirect("/admin/login");
}
