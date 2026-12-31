"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import { Count } from "@/components/num";
import { Trend } from "@/components/trend";
import type { Warmth } from "@/lib/types";
import { heatOf, HEATS } from "@/lib/words";

/** How warm a relationship is, for a line in a list: a dot on its way from cold to warm, and the number. */
export function Heat({ score, className }: { score: number; className?: string }) {
  const { label, bar } = HEATS[heatOf(score)];
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap", className)} title={`${label}, ${score} of 100`}>
      <span aria-hidden className="relative h-1 w-12 rounded-full bg-groove">
        <span className={cn("absolute top-1/2 size-2.5 -translate-1/2 rounded-full ring-2 ring-sheet", bar)} style={{ left: `${Math.min(92, Math.max(8, score))}%` }} />
      </span>
      <span className="w-6 text-right font-medium">{score}</span>
      <span className="sr-only">of 100, {label}</span>
    </span>
  );
}

/** A dot of the same colours, for narrow places. */
export const HeatDot = ({ score, className }: { score: number; className?: string }) => {
  const { label, bar } = HEATS[heatOf(score)];
  return <span role="img" aria-label={`${label}, ${score} of 100`} title={`${label}, ${score} of 100`} className={cn("inline-block size-2 shrink-0 rounded-full", bar, className)} />;
};

/** The whole way from cold to warm, with a knob where the score is. */
export const WarmTrack = ({ score, className }: { score: number; className?: string }) => (
  <span aria-hidden className={cn("warmth relative block h-2.5 rounded-full", className)}>
    <motion.span
      className="absolute top-1/2 size-5 -translate-1/2 rounded-full bg-white shadow-[0_0_0_1px_rgb(20_24_36/0.12),0_3px_8px_rgb(20_24_36/0.25)]"
      initial={{ left: "50%" }}
      animate={{ left: `${Math.min(97.5, Math.max(2.5, score))}%` }}
      transition={{ type: "spring", duration: 0.9, bounce: 0.22 }}
    />
  </span>
);

/** The same in full, for the one who is open. */
export function WarmthOf({ w, className }: { w: Pick<Warmth, "score" | "before" | "why">; className?: string }) {
  return (
    <section aria-label="Warmth" className={className}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[0.9375rem]">Warmth</h2>
        <span className="flex items-baseline gap-1.5">
          <b className="text-lg leading-none tracking-[-0.02em]">
            <Count value={w.score} />
            <span className="sr-only"> of 100</span>
          </b>
          <Trend by={w.score - w.before} unit="" up="warmer" down="colder" title={`${w.before} of 100 thirty days ago`} />
        </span>
      </div>
      <WarmTrack score={w.score} className="mt-2.5" />
      <p className="mt-2.5 text-soft">{w.why}</p>
    </section>
  );
}
