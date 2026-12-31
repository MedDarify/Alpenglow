"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { steps } from "@/lib/chart";
import { addDays, eur0, eurShort, month, short } from "@/lib/format";
import type { Figures, Term } from "@/lib/types";

const LOOK = { won: { label: "Won", color: "var(--main)" }, before: { label: "Quarter before", color: "var(--lead)" } } satisfies ChartConfig;

type Point = { day: string; won: number | null; before: number | null; ahead?: number };

/**
 * What was won since the quarter began, one step up for every signature. The grey line is the quarter before, the dashed one
 * the goal, and the dots lead to where the forecast ends.
 */
export function Climb({ f, term, today, className }: { f: Figures; term: Term; today: string; className?: string }) {
  const last = f.days.at(-1);
  const now = !!last && last.day === today && today < term.ends;
  const points: Point[] = f.days.map((d) => ({ ...d }));
  // The days to come: from today to where the forecast ends.
  if (now) {
    points.at(-1)!.ahead = last.won;
    for (let d = addDays(today, 1); d <= term.ends; d = addDays(d, 1)) points.push({ day: d, won: null, before: null, ...(d === term.ends && { ahead: f.expected }) });
  }
  const top = Math.max(f.quota, f.won, now ? f.expected : 0, ...f.days.map((d) => d.before)) * 1.08;
  const months = points.filter((d) => d.day.endsWith("-01")).map((d) => d.day);
  return (
    <ChartContainer config={LOOK} className={className} initialDimension={{ width: 720, height: 230 }}>
      <ComposedChart data={points} margin={{ top: 14, right: 10, bottom: 0, left: 0 }} accessibilityLayer>
        <defs>
          <linearGradient id="climb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--main)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--main)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} syncWithTicks stroke="var(--line)" />
        <XAxis dataKey="day" ticks={months} tickFormatter={(d: string) => month(d)} tickLine={false} axisLine={false} tickMargin={10} interval={0} textAnchor="start" tick={{ fill: "var(--soft)" }} />
        <YAxis orientation="right" width={46} domain={[0, top]} ticks={steps(top)} tickFormatter={eurShort} tickLine={false} axisLine={false} tick={{ fill: "var(--soft)" }} />
        <ChartTooltip
          cursor={{ stroke: "var(--soft)", strokeDasharray: "3 3" }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as Point | undefined;
            if (!active || !p || p.won === null) return null;
            return (
              <div className="grid gap-1 rounded-lg bg-sheet px-3 py-2 text-[0.8125rem] shadow-lift">
                <span className="font-semibold">{short(p.day)}</span>
                <span className="flex justify-between gap-4 text-soft">
                  Won <b className="text-ink">{eur0(p.won)}</b>
                </span>
                <span className="flex justify-between gap-4 text-soft">
                  Quarter before <b className="text-ink">{eur0(p.before ?? 0)}</b>
                </span>
              </div>
            );
          }}
        />
        <Line dataKey="before" type="stepAfter" stroke="var(--lead)" strokeOpacity={0.6} strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
        <Area dataKey="won" type="stepAfter" stroke="var(--main)" strokeWidth={2.2} fill="url(#climb)" animationDuration={900} activeDot={{ r: 4, fill: "var(--main)", stroke: "var(--sheet)", strokeWidth: 2 }} connectNulls={false} />
        {f.quota > 0 && <ReferenceLine y={f.quota} stroke="var(--ink)" strokeOpacity={0.55} strokeDasharray="3 4" label={{ value: `Goal ${eurShort(f.quota)}`, position: "insideTopLeft", fill: "var(--ink)", fontSize: 12, fontWeight: 600, dy: -2 }} />}
        {now && <Line dataKey="ahead" type="linear" stroke="var(--main)" strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" dot={false} activeDot={false} connectNulls isAnimationActive={false} />}
        {now && <ReferenceDot x={last.day} y={last.won} r={5} fill="var(--main)" stroke="var(--sheet)" strokeWidth={2.5} />}
        {now && <ReferenceDot x={term.ends} y={f.expected} r={4} fill="var(--sheet)" stroke="var(--main)" strokeWidth={2} />}
      </ComposedChart>
    </ChartContainer>
  );
}
