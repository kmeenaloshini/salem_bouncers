import nodemailer, { type Transporter } from "nodemailer";
import { sha256Hex } from "@/server/lib/crypto";
import { EmailSendError, type EmailMessage, type EmailProvider, type EmailSendResult } from "../email.types";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
  timeoutMs: number;
}

interface CachedTransportEntry {
  key: string;
  transport: Transporter;
  activeSends: number;
  retired: boolean;
}

let cachedTransport: CachedTransportEntry | undefined;

function closeIfIdle(entry: CachedTransportEntry): void {
  if (entry.retired && entry.activeSends === 0) {
    try {
      entry.transport.close();
    } catch {
      // Ignore transport close errors during deferred cleanup.
    }
  }
}

/** For tests only. */
export function resetSmtpTransportForTests(): void {
  if (cachedTransport) {
    cachedTransport.retired = true;
    closeIfIdle(cachedTransport);
    cachedTransport = undefined;
  }
}

function acquireTransportEntry(config: SmtpConfig): CachedTransportEntry {
  const hasAuth = Boolean(config.user && config.password);
  const requireTLS = !config.secure && (process.env.NODE_ENV === "production" || hasAuth);
  const passwordHash = config.password ? sha256Hex(config.password) : "";
  const key = `${config.host}:${config.port}:${config.secure}:${requireTLS}:${config.user ?? ""}:${passwordHash}:${config.timeoutMs}`;
  if (cachedTransport?.key === key) {
    cachedTransport.activeSends += 1;
    return cachedTransport;
  }

  if (cachedTransport) {
    const previous = cachedTransport;
    previous.retired = true;
    closeIfIdle(previous);
  }

  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS,
    tls: {
      rejectUnauthorized: true,
      minVersion: "TLSv1.2",
    },
    auth: hasAuth ? { user: config.user, pass: config.password } : undefined,
    connectionTimeout: config.timeoutMs,
    greetingTimeout: config.timeoutMs,
    socketTimeout: config.timeoutMs,
  });
  cachedTransport = { key, transport, activeSends: 1, retired: false };
  return cachedTransport;
}

/** Generic SMTP (Gmail app password, Zoho, Brevo, Amazon SES SMTP, ...). */
export function createSmtpProvider(config: SmtpConfig): EmailProvider {
  return {
    name: "smtp",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      const entry = acquireTransportEntry(config);
      try {
        const info = await entry.transport.sendMail({
          from: config.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
          replyTo: message.replyTo,
        });
        return { providerMessageId: typeof info.messageId === "string" ? info.messageId : undefined };
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        const suffix = typeof code === "string" ? ` (${code})` : "";
        throw new EmailSendError(`SMTP send failed${suffix}`, { cause: error });
      } finally {
        entry.activeSends -= 1;
        closeIfIdle(entry);
      }
    },
  };
}
