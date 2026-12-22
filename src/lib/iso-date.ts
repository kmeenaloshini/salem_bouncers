/**
 * Strict calendar-date validation shared by the report query parsers.
 * Rejects impossible dates such as 2026-02-31 (JavaScript would silently roll them over).
 */
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isRealIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== value) return false;
  const year = parsed.getUTCFullYear();
  return year >= 2000 && year <= 2100;
}
