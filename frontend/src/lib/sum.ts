import type { Line } from "./types";

/** What the lines of a quote come to. The same sum as money.rs in the back end, which has the last word. */
export function net(lines: Pick<Line, "qty" | "cents">[], discountBp: number) {
  const full = lines.reduce((s, l) => s + l.qty * l.cents, 0);
  const off = Math.floor((full * discountBp + 5_000) / 10_000);
  return { full, off, total: full - off };
}

/** 1050 is "10.5%". For a discount, which is read exactly. */
export const exact = (bp: number) => `${Number((bp / 100).toFixed(2))}%`;
