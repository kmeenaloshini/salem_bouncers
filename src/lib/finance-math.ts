/**
 * Exact integer basis-point commission calculation rounded to nearest INR.
 * Shared by backend validation/persistence and the Finance UI live preview.
 */
export function computeCommissionInr(earningBasisInr: number, percentage: number | string): number {
  const pct = typeof percentage === "string" ? Number(percentage) : percentage;
  if (!Number.isFinite(earningBasisInr) || !Number.isFinite(pct) || earningBasisInr <= 0 || pct <= 0) {
    return 0;
  }
  const basisPoints = Math.round(pct * 100); // e.g. 12.50% -> 1250 bps
  return Math.round((earningBasisInr * basisPoints) / 10_000);
}
