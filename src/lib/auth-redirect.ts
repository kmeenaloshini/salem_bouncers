const DEFAULT_ADMIN_DESTINATION = "/admin/dashboard";

/**
 * Validates an internal admin post-login redirect target.
 * Rejects external URLs, protocol-relative URLs, backslashes, and non-admin paths.
 */
export function resolveSafeAdminNext(rawNext: string | null | undefined): string {
  if (!rawNext || typeof rawNext !== "string") {
    return DEFAULT_ADMIN_DESTINATION;
  }

  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/admin/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return DEFAULT_ADMIN_DESTINATION;
  }

  if (trimmed === "/admin/login" || trimmed.startsWith("/admin/login?") || trimmed.startsWith("/admin/login#")) {
    return DEFAULT_ADMIN_DESTINATION;
  }

  return trimmed;
}
