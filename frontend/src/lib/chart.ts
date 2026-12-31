/** Small sums for the charts. */

/** Round steps for a scale of money, at most five of them. */
export function steps(top: number): number[] {
  if (top <= 0) return [];
  const rough = top / 5;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((s) => s >= rough)!;
  return Array.from({ length: Math.floor(top / step) }, (_, i) => (i + 1) * step);
}

/** How much more or less, in whole percent. Null when there is nothing to compare with. */
export const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
