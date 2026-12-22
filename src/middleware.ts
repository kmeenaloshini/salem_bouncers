
import { NextResponse, type NextRequest } from "next/server";
import { resolveSafeAdminNext } from "@/lib/auth-redirect";
import { SESSION_COOKIE, verifySession } from "@/server/auth/session";

const PUBLIC_AUTH_ROUTES = new Set([
  "/api/auth/login",
  "/api/auth/logout",
]);

function buildRequestId(request: NextRequest): string {
  const incoming = request.headers.get("x-request-id");
  return incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)
    ? incoming
    : crypto.randomUUID();
}

function jsonAuthError(
  request: NextRequest,
  status: 401 | 403,
  code: "UNAUTHORIZED" | "FORBIDDEN",
  message: string,
) {
  const requestId = buildRequestId(request);

  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Request-Id": requestId,
  };

  if (status === 401) {
    headers["WWW-Authenticate"] = "Bearer";
  }

  return NextResponse.json(
    {
      success: false,
      error: { code, message },
      requestId,
    },
    { status, headers },
  );
}

function hasAdminAccess(role: string | undefined): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PUBLIC_AUTH_ROUTES.has(pathname)) {
    return NextResponse.next();
  }

  const isAdminApi = pathname.startsWith("/api/admin/");
  const isProtectedAuthApi = pathname.startsWith("/api/auth/");
  const isAdminPage =
    pathname === "/admin" || pathname.startsWith("/admin/");

  if (!isAdminApi && !isProtectedAuthApi && !isAdminPage) {
    return NextResponse.next();
  }

  const session = await verifySession(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  const isAdminSession = Boolean(
    session && hasAdminAccess(session.role),
  );

  if (isAdminApi || isProtectedAuthApi) {
    if (!session) {
      return jsonAuthError(
        request,
        401,
        "UNAUTHORIZED",
        "Authentication required.",
      );
    }

    if (!hasAdminAccess(session.role)) {
      return jsonAuthError(
        request,
        403,
        "FORBIDDEN",
        "Administrator privileges are required.",
      );
    }

    return NextResponse.next();
  }

  if (pathname === "/admin/login") {
    if (isAdminSession) {
      const dest = resolveSafeAdminNext(
        request.nextUrl.searchParams.get("next"),
      );

      return NextResponse.redirect(new URL(dest, request.url));
    }

    return NextResponse.next();
  }

  if (pathname === "/admin") {
    const target = isAdminSession
      ? "/admin/dashboard"
      : "/admin/login";

    return NextResponse.redirect(new URL(target, request.url));
  }

  if (!isAdminSession) {
    const loginUrl = new URL("/admin/login", request.url);

    const safeNext = resolveSafeAdminNext(
      `${pathname}${search}`,
    );

    if (safeNext !== "/admin/dashboard") {
      loginUrl.searchParams.set("next", safeNext);
    }

    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/auth/:path*",
  ],
};
