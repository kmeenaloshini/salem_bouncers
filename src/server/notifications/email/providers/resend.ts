import { EmailSendError, type EmailMessage, type EmailProvider, type EmailSendResult } from "../email.types";

export interface ResendConfig {
  apiKey: string;
  from: string;
  timeoutMs: number;
}

interface ResendResponse {
  id?: string;
  name?: string;
  message?: string;
}

/** Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export function createResendProvider(config: ResendConfig): EmailProvider {
  return {
    name: "resend",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      let response: Response;
      try {
        response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
            ...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {}),
          },
          body: JSON.stringify({
            from: config.from,
            to: message.to,
            subject: message.subject,
            html: message.html,
            text: message.text,
            ...(message.replyTo ? { reply_to: message.replyTo } : {}),
          }),
          signal: AbortSignal.timeout(config.timeoutMs),
        });
      } catch (error) {
        const reason = error instanceof Error ? error.name : "NetworkError";
        throw new EmailSendError(`Resend request failed (${reason})`, { cause: error });
      }

      const payload = (await response.json().catch(() => null)) as ResendResponse | null;

      if (!response.ok) {
        const label = payload?.name ? ` ${payload.name}` : "";
        throw new EmailSendError(
          `Resend rejected the email (HTTP ${response.status}${label}): ${payload?.message ?? "no details"}`,
        );
      }

      return { providerMessageId: payload?.id };
    },
  };
}
