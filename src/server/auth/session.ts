import { SignJWT, jwtVerify } from "jose";
import { notConfigured } from "@/server/lib/errors";

/**
 * Signed admin session token (HS256 JWT) stored in an HttpOnly cookie.
 * Edge-safe: used by `src/middleware.ts` as well as Node.js route handlers.
 */
export const SESSION_COOKIE = "sb_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours (28800s)
export const SESSION_ISSUER = "salem-bouncers";
export const SESSION_ALGORITHM = "HS256";
export const MIN_AUTH_SECRET_LENGTH = 32;

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  sessionVersion: number;
}

function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw notConfigured(
      `AUTH_SECRET must be set and at least ${MIN_AUTH_SECRET_LENGTH} characters long.`,
    );
  }
  return new TextEncoder().encode(secret);
}

export function isCookieSecure(): boolean {
  const override = process.env.COOKIE_SECURE?.trim();
  if (override === "false") return false;
  if (override === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function signSession(payload: SessionPayload): Promise<string> {
  const secret = getAuthSecretBytes();
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    sessionVersion: payload.sessionVersion,
  })
    .setProtectedHeader({ alg: SESSION_ALGORITHM })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .setIssuer(SESSION_ISSUER)
    .sign(secret);
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || typeof token !== "string") return null;

  const rawSecret = process.env.AUTH_SECRET?.trim();
  if (!rawSecret || rawSecret.length < MIN_AUTH_SECRET_LENGTH) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(rawSecret), {
      issuer: SESSION_ISSUER,
      algorithms: [SESSION_ALGORITHM],
    });

    if (
      typeof payload.sub !== "string" ||
      payload.sub.length === 0 ||
      typeof payload.email !== "string" ||
      payload.email.length === 0 ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string" ||
      payload.role.length === 0 ||
      typeof payload.sessionVersion !== "number" ||
      !Number.isInteger(payload.sessionVersion) ||
      payload.sessionVersion < 1
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      sessionVersion: payload.sessionVersion,
    };
  } catch {
    return null;
  }
}

export function buildSessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isCookieSecure(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function buildClearedSessionCookie() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isCookieSecure(),
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  };
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = part.slice(eqIndex + 1).trim();
      if (!rawValue) return null;
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}
