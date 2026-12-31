"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import { StageTag } from "@/components/stage";
import { Count } from "@/components/num";
import { percent } from "@/lib/format";
import type { Stage, StageRow } from "@/lib/types";

export const HUES: Record<Stage, string> = { lead: "var(--lead)", qualified: "var(--qualified)", proposal: "var(--proposal)", terms: "var(--terms)", won: "var(--good)", lost: "var(--warn)" };

export type Reach = { stage: Stage; came: number; /** Of those who came here, how many went on. Not known for the end. */ onward?: number };

/** How many deals of the last year came to every stage, and to the end. */
export const reaches = (rows: StageRow[], landed: number): Reach[] => [...rows.map(({ stage, came, onward }) => ({ stage, came, onward })), { stage: "won", came: landed }];
/** The stage where the most deals end. */
export const leak = (rows: StageRow[]) => rows.filter((r) => r.came > 0).toSorted((a, b) => a.onward - b.onward)[0];

const [W, H] = [1000, 200];

/** The way of all deals as a river: it gets narrower where deals are lost. */
export function River({ rows, landed }: { rows: StageRow[]; landed: number }) {
  const all = reaches(rows, landed);
  const worst = leak(rows);
  const most = Math.max(1, ...all.map((r) => r.came));
  const step = W / all.length;
  const half = (r?: Reach) => Math.max(r?.came ? 3 : 0, ((r?.came ?? 0) / most) * (H / 2));
  return (
    <div className="mt-4">
      <ol className="grid grid-cols-5">
        {all.map((r) => (
          <li key={r.stage} className="min-w-0 pr-2">
            <StageTag stage={r.stage} className="max-w-full text-[0.8125rem] font-normal text-soft max-sm:text-xs max-sm:tracking-tight max-sm:[&>span]:hidden" />
            <p className="text-[1.4375rem] leading-tight font-semibold tracking-[-0.035em]">
              <Count value={r.came} />
            </p>
          </li>
        ))}
      </ol>
      <motion.svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-2 h-40 w-full opacity-85" initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.9, ease: [0.3, 0, 0.1, 1] }}>
        <defs>
          {all.map((r, i) => (
            <linearGradient key={r.stage} id={`river-${r.stage}`}>
              <stop offset="0.45" stopColor={HUES[r.stage]} />
              <stop offset="1" stopColor={HUES[all[i + 1]?.stage ?? r.stage]} />
            </linearGradient>
          ))}
        </defs>
        {all.map((r, i) => {
          const [x, mid, a, b] = [i * step, H / 2, half(r), half(all[i + 1] ?? r)];
          const [c, e] = [x + step * 0.45, x + step + 0.5];
          const bend = (c + e) / 2;
          return <path key={r.stage} fill={`url(#river-${r.stage})`} d={`M${x} ${mid - a}H${c}C${bend} ${mid - a} ${bend} ${mid - b} ${e} ${mid - b}V${mid + b}C${bend} ${mid + b} ${bend} ${mid + a} ${c} ${mid + a}H${x}Z`} />;
        })}
      </motion.svg>
      <ol className="mt-2 grid grid-cols-5 text-[0.8125rem]">
        {all.map((r) => (
          <li key={r.stage} className={cn("pr-2", r.stage === worst?.stage ? "font-medium text-amber-ink" : "text-soft")}>
            {r.onward !== undefined ? <>{percent(r.onward)} go on</> : rows[0]?.came ? <span className="text-good-ink">{percent((r.came / rows[0].came) * 10_000)} of all</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
