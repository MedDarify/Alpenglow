"use client";

import { Bar, CartesianGrid, ComposedChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { steps } from "@/lib/chart";
import { eur0, eurShort, short } from "@/lib/format";
import type { Figures, Week } from "@/lib/types";

const LOOK = {
  won: { label: "Won", color: "var(--ridge-1)" },
  commit: { label: "Nearly agreed", color: "var(--ridge-2)" },
  best: { label: "Possible", color: "var(--ridge-3)" },
} satisfies ChartConfig;

/** A square of the pattern in the legend, the same as in the chart. */
export const Key = ({ of }: { of: "won" | "commit" | "best" }) => <span aria-hidden className={of === "won" ? "size-3 rounded-[3px] bg-ridge-1" : of === "commit" ? "size-3 rounded-[3px] bg-ridge-2" : "hatch size-3 rounded-[3px] ring-1 ring-ridge-2 ring-inset"} />;

/** How high the quarter can climb, week by week: what is won, what is nearly agreed on top of it, and what is possible. */
export function WeeksAhead({ f }: { f: Figures }) {
  const top = Math.max(f.quota, ...f.weeks.map((w) => w.won + w.commit + w.best)) * 1.08;
  return (
    <ChartContainer config={LOOK} className="aspect-auto h-64 w-full" initialDimension={{ width: 760, height: 288 }}>
      <ComposedChart data={f.weeks} margin={{ top: 14, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%" accessibilityLayer>
        <defs>
          <pattern id="maybe" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="7" height="7" fill="var(--ridge-4)" fillOpacity="0.55" />
            <rect width="2" height="7" fill="var(--ridge-2)" />
          </pattern>
        </defs>
        <CartesianGrid vertical={false} syncWithTicks stroke="var(--line)" />
        <XAxis dataKey="ends" tickFormatter={(d: string) => short(d)} tickLine={false} axisLine={false} tickMargin={10} minTickGap={14} tick={{ fill: "var(--soft)" }} />
        <YAxis orientation="right" width={48} domain={[0, top]} ticks={steps(top)} tickFormatter={eurShort} tickLine={false} axisLine={false} tick={{ fill: "var(--soft)" }} />
        <ChartTooltip
          cursor={{ fill: "var(--ink)", fillOpacity: 0.05 }}
          content={({ active, payload }) => {
            const w = payload?.[0]?.payload as Week | undefined;
            if (!active || !w) return null;
            return (
              <div className="grid gap-1 rounded-lg bg-sheet px-3 py-2 text-[0.8125rem] shadow-lift">
                <span className="font-semibold">Until {short(w.ends)}</span>
                {(["won", "commit", "best"] as const).map(
                  (k) =>
                    w[k] > 0 && (
                      <span key={k} className="flex items-center gap-2 text-soft">
                        <Key of={k} />
                        {LOOK[k].label} <b className="ml-auto pl-4 text-ink">{eur0(w[k])}</b>
                      </span>
                    ),
                )}
              </div>
            );
          }}
        />
        <Bar dataKey="won" stackId="a" fill="var(--ridge-1)" radius={4} stroke="var(--sheet)" strokeWidth={1} animationDuration={700} />
        <Bar dataKey="commit" stackId="a" fill="var(--ridge-2)" radius={4} stroke="var(--sheet)" strokeWidth={1} animationDuration={700} />
        <Bar dataKey="best" stackId="a" fill="url(#maybe)" radius={4} stroke="var(--sheet)" strokeWidth={1} animationDuration={700} />
        {f.quota > 0 && <ReferenceLine y={f.quota} stroke="var(--ink)" strokeOpacity={0.55} strokeDasharray="3 4" label={{ value: `Goal ${eurShort(f.quota)}`, position: "insideTopLeft", fill: "var(--ink)", fontSize: 12, fontWeight: 600, dy: -2 }} />}
      </ComposedChart>
    </ChartContainer>
  );
}
