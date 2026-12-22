import { getEnv } from "@/server/config/env";
import type { EmailProvider } from "./email.types";
import { createResendProvider } from "./providers/resend";
import { createSmtpProvider } from "./providers/smtp";

/**
 * Returns the configured provider, or null when EMAIL_PROVIDER=none.
 * With null, enquiries are still saved; their notification simply stays PENDING until a provider
 * is configured, at which point the retry job delivers the backlog. Nothing pretends to be sent.
 */
export function getEmailProvider(): EmailProvider | null {
  const env = getEnv();

  switch (env.EMAIL_PROVIDER) {
    case "resend":
      return createResendProvider({
        apiKey: env.RESEND_API_KEY as string,
        from: env.EMAIL_FROM as string,
        timeoutMs: env.EMAIL_SEND_TIMEOUT_MS,
      });
    case "smtp":
      return createSmtpProvider({
        host: env.SMTP_HOST as string,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        user: env.SMTP_USER,
        password: env.SMTP_PASSWORD,
        from: env.EMAIL_FROM as string,
        timeoutMs: env.EMAIL_SEND_TIMEOUT_MS,
      });
    default:
      return null;
  }
}
