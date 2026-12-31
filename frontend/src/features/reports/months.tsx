"use client";

import { Bar, CartesianGrid, Cell, ComposedChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { steps } from "@/lib/chart";
import { count, eur0, eurShort, month } from "@/lib/format";
import type { Month } from "@/lib/types";

const LOOK = { won: { label: "Won", color: "var(--ridge-1)" } } satisfies ChartConfig;

/** What was won in every month of the last year. A month that reached its goal stands in the full colour. */
export function Months({ months, now }: { months: Month[]; now: string }) {
  const goal = months.at(-1)?.goal ?? 0;
  const top = Math.max(goal, ...months.map((m) => m.won)) * 1.1 || 1;
  return (
    <ChartContainer config={LOOK} className="aspect-auto h-60 w-full" initialDimension={{ width: 760, height: 240 }}>
      <ComposedChart data={months} margin={{ top: 14, right: 0, bottom: 0, left: 0 }} barCategoryGap="26%" accessibilityLayer>
        <CartesianGrid vertical={false} syncWithTicks stroke="var(--line)" />
        <XAxis dataKey="starts" tickFormatter={(d: string) => month(d).slice(0, 3)} tickLine={false} axisLine={false} tickMargin={10} minTickGap={6} tick={{ fill: "var(--soft)" }} />
        <YAxis orientation="right" width={48} domain={[0, top]} ticks={steps(top)} tickFormatter={eurShort} tickLine={false} axisLine={false} tick={{ fill: "var(--soft)" }} />
        <ChartTooltip
          cursor={{ fill: "var(--ink)", fillOpacity: 0.05 }}
          content={({ active, payload }) => {
            const m = payload?.[0]?.payload as Month | undefined;
            if (!active || !m) return null;
            return (
              <div className="grid gap-0.5 rounded-lg bg-sheet px-3 py-2 text-[0.8125rem] shadow-lift">
                <span className="text-soft">
                  {month(m.starts)} {m.starts.slice(0, 4)}
                  {m.starts.slice(0, 7) === now.slice(0, 7) && ", until today"}
                </span>
                <b>{eur0(m.won)}</b>
                <span className="text-soft">{count(m.deals, "deal")}</span>
              </div>
            );
          }}
        />
        <Bar dataKey="won" radius={4} maxBarSize={46} animationDuration={700}>
          {months.map((m) => (
            <Cell key={m.starts} fill={goal > 0 && m.won >= goal ? "var(--ridge-1)" : "var(--ridge-2)"} />
          ))}
        </Bar>
        {goal > 0 && <ReferenceLine y={goal} stroke="var(--ink)" strokeOpacity={0.55} strokeDasharray="3 4" />}
      </ComposedChart>
    </ChartContainer>
  );
}
