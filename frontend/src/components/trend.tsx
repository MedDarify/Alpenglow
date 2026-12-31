import { cn } from "cn";

/** How a number moved, in words. `less` is for numbers that should go down, such as days to a signature. */
export function Trend({ by, unit = "%", up = "more", down = "less", less, title, className }: { by: number | null; unit?: string; up?: string; down?: string; less?: boolean; title?: string; className?: string }) {
  if (by === null) return null;
  return (
    <span title={title} className={cn("text-[0.8125rem] font-semibold whitespace-nowrap", by === 0 ? "font-medium text-soft" : by > 0 !== !!less ? "text-good-ink" : "text-amber-ink", className)}>
      {by === 0 ? "the same" : `${Math.abs(by)}${unit} ${by > 0 ? up : down}`}
    </span>
  );
}

/** Twelve weeks as one line. The last point is now. */
export function Spark({ run, className }: { run: number[]; className?: string }) {
  const [low, high] = [Math.min(...run), Math.max(...run)];
  const at = (n: number, i: number) => `${3 + (i / (run.length - 1)) * 58} ${22 - ((n - low) / (high - low || 1)) * 18}`;
  return (
    <svg aria-hidden viewBox="0 0 66 26" className={cn("h-[1.625rem] w-[4.125rem] overflow-visible", className)} fill="none" stroke="currentColor">
      <path d={`M${run.map(at).join("L")}`} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${at(run.at(-1)!, run.length - 1)}h0`} strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
