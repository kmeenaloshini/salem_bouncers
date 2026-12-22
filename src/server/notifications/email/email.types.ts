export interface EmailMessage {
  to: string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  /** Lets providers that support it (Resend) de-duplicate if the same send is repeated. */
  idempotencyKey?: string;
}

export interface EmailSendResult {
  providerMessageId?: string;
}

/**
 * Anything that can deliver a transactional email. Add a new provider by implementing this
 * interface and registering it in `provider-factory.ts`; nothing else changes.
 */
export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export class EmailSendError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "EmailSendError";
  }
}
