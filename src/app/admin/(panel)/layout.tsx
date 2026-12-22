import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminLayout from "@/portals/admin/layouts/AdminLayout";
import { authenticateAdminToken } from "@/server/auth/admin-guard";
import { SESSION_COOKIE } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  let admin;
  try {
    admin = await authenticateAdminToken(token);
  } catch {
    redirect("/admin/login");
  }

  return (
    <AdminLayout
      initialAdmin={{
        id: admin.adminId,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      }}
    >
      {children}
    </AdminLayout>
  );
}
