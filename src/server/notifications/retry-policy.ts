/**
 * Exponential backoff with jitter.
 *   attempt 1 failed -> wait ~base,   attempt 2 -> ~2x base,   attempt 3 -> ~4x base ... capped.
 * Jitter (+0–20%) stops many failed notifications retrying at the same instant.
 */
export function computeRetryDelaySeconds(
  failedAttempt: number,
  baseSeconds: number,
  maxSeconds: number,
  random: () => number = Math.random,
): number {
  const exponent = Math.max(0, failedAttempt - 1);
  const raw = baseSeconds * 2 ** Math.min(exponent, 20);
  const capped = Math.min(raw, maxSeconds);
  const jitter = 1 + random() * 0.2;
  return Math.min(Math.round(capped * jitter), maxSeconds);
}

/** Strip anything that looks like an e-mail address and cap the length before storing an error. */
export function sanitizeErrorForStorage(message: string): string {
  return message
    .replace(/[^\s<>"']+@[^\s<>"']+/g, "[email]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);
}
