"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AuthApiError,
  fetchCurrentAdmin,
  logoutAdmin,
  type AdminUserProfile,
} from "@/lib/api/auth-client";
import { resolveSafeAdminNext } from "@/lib/auth-redirect";

interface AdminAuthContextValue {
  admin: AdminUserProfile | null;
  loggingOut: boolean;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({
  initialAdmin,
  children,
}: {
  initialAdmin: AdminUserProfile | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<AdminUserProfile | null>(initialAdmin);
  const [loggingOut, setLoggingOut] = useState(false);
  const redirectingRef = useRef(false);

  const redirectToLogin = useCallback(
    (preserveNext: boolean) => {
      if (redirectingRef.current) return;
      redirectingRef.current = true;
      setAdmin(null);

      if (preserveNext && pathname) {
        const safeNext = resolveSafeAdminNext(pathname);
        const target =
          safeNext !== "/admin/dashboard"
            ? `/admin/login?next=${encodeURIComponent(safeNext)}`
            : "/admin/login";
        router.replace(target);
      } else {
        router.replace("/admin/login");
      }
      router.refresh();
    },
    [pathname, router],
  );

  const refreshSession = useCallback(async () => {
    try {
      const user = await fetchCurrentAdmin();
      setAdmin(user);
    } catch (error) {
      if (error instanceof AuthApiError && (error.status === 401 || error.status === 403)) {
        redirectToLogin(true);
      }
    }
  }, [redirectToLogin]);

  useEffect(() => {
    setAdmin(initialAdmin);
    redirectingRef.current = false;
  }, [initialAdmin]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCurrentAdmin(controller.signal)
      .then((user) => {
        setAdmin(user);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (error instanceof AuthApiError && (error.status === 401 || error.status === 403)) {
          redirectToLogin(true);
        }
      });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshSession();
      }
    };

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await originalFetch(input, init);
      if (response.status === 401) {
        const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
        if (url.startsWith("/api/admin/") || url === "/api/auth/me") {
          redirectToLogin(true);
        }
      }
      return response;
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      controller.abort();
      window.fetch = originalFetch;
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [redirectToLogin, refreshSession]);

  const logout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutAdmin();
    } catch {
      // Clear local state and return to login even if the network request fails.
    } finally {
      setAdmin(null);
      setLoggingOut(false);
      redirectToLogin(false);
    }
  }, [loggingOut, redirectToLogin]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({ admin, loggingOut, logout, refreshSession }),
    [admin, loggingOut, logout, refreshSession],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside <AdminAuthProvider>");
  }
  return ctx;
}
