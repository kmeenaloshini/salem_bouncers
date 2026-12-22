import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { resolveSafeAdminNext } from "@/lib/auth-redirect";
import LoginPage from "@/portals/admin/pages/LoginPage";
import { authenticateAdminToken } from "@/server/auth/admin-guard";
import { SESSION_COOKIE } from "@/server/auth/session";

export const metadata = { title: "Admin Login – Salem Bouncers" };
export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  let authenticated = false;
  if (token) {
    try {
      await authenticateAdminToken(token);
      authenticated = true;
    } catch {
      authenticated = false;
    }
  }

  if (authenticated) {
    const resolvedParams = await searchParams;
    redirect(resolveSafeAdminNext(resolvedParams.next));
  }

  return (
    <Suspense>
      <LoginPage />
    </Suspense>
  );
}
