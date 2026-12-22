import { z } from "zod";
import { getEnv } from "@/server/config/env";
import { prisma } from "@/server/db/prisma";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/server/auth/password";
import { buildSessionCookie, signSession } from "@/server/auth/session";
import { getClientIp } from "@/server/lib/client-ip";
import { forbidden, notConfigured, unauthorized, validationError } from "@/server/lib/errors";
import { jsonSuccess, readJsonBody, withApiHandler } from "@/server/lib/http";
import { assertAllowedOrigin } from "@/server/lib/request-guards";
import {
  enforceLoginAccountRateLimit,
  enforceLoginIpRateLimit,
  hashAuthIdentifier,
} from "@/server/rate-limit/auth-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;

const loginBodySchema = z.object({
  email: z
    .string({ error: (issue) => (issue.input === undefined ? "Enter your email address." : undefined) })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(254, "Email address is too long."),
  password: z
    .string({ error: (issue) => (issue.input === undefined ? "Enter your password." : undefined) })
    .min(1, "Enter your password.")
    .max(200, "Password is too long."),
});

function mapZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

/** POST /api/auth/login — authenticates an admin and sets an HttpOnly session cookie. */
export const POST = withApiHandler("auth.login", async (request, { requestId, log }) => {
  assertAllowedOrigin(request.headers);

  const env = getEnv();
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
    throw notConfigured("AUTH_SECRET must be set and at least 32 characters long.");
  }

  const clientIp = getClientIp(request.headers, env.CLIENT_IP_HEADER, env.TRUSTED_PROXY_HOPS);
  let ipHash: string | null = null;
  if (clientIp) {
    ipHash = hashAuthIdentifier("ip", clientIp);
    await enforceLoginIpRateLimit(ipHash);
  } else {
    log.warn("client IP unavailable: skipping IP login rate limit");
  }

  const rawBody = await readJsonBody(request, MAX_BODY_BYTES);
  const parsed = loginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw validationError(mapZodFieldErrors(parsed.error));
  }

  const { email, password } = parsed.data;
  const emailHash = hashAuthIdentifier("email", email);
  await enforceLoginAccountRateLimit(emailHash, ipHash);

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      role: true,
      isActive: true,
      sessionVersion: true,
    },
  });

  if (!user) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    log.warn("admin login failed", { reason: "unknown_user" });
    throw unauthorized("Invalid email or password.");
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    log.warn("admin login failed", { reason: "invalid_password", adminId: user.id });
    throw unauthorized("Invalid email or password.");
  }

  if (!user.isActive) {
    log.warn("admin login failed", { reason: "inactive_account", adminId: user.id });
    throw unauthorized("This administrator account is inactive.");
  }

  if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
  log.warn("admin login failed", { reason: "non_admin_role", adminId: user.id });
  throw forbidden("Administrator privileges are required.");
}

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = await signSession({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionVersion: user.sessionVersion,
  });

  const response = jsonSuccess(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    },
    requestId,
  );
  response.cookies.set(buildSessionCookie(token));

  log.info("admin login succeeded", { adminId: user.id });
  return response;
});
