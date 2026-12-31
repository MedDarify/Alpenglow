"use client";

import { cn } from "cn";
import { Face } from "@/components/face";
import { Count, Money } from "@/components/num";
import { QuarterPick, useQuarter } from "@/components/quarter-pick";
import { Empty, Head, Section, Trouble, Wait } from "@/components/state";
import { Cell, Line, Table } from "@/components/table";
import { useWho, Whose } from "@/components/whose";
import { count, eur0, eurShort, first, month, percent, share } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";
import type { Deal, Figures, SourceRow } from "@/lib/types";
import { SOURCES } from "@/lib/words";
import { useDealsQuery, useFiguresQuery } from "@/store/api";
import { Months } from "./months";
import { leak, River } from "./river";

function Year({ f }: { f: Figures }) {
  const { today } = useTeam();
  const all = f.months.reduce((n, m) => n + m.won, 0);
  const best = f.months.toSorted((a, b) => b.won - a.won)[0];
  const reached = f.months.filter((m) => m.goal > 0 && m.won >= m.goal).length;
  return (
    <div className="grid items-start gap-x-7 gap-y-5 @4xl:grid-cols-[minmax(0,1fr)_16rem]">
      <section aria-label="Won month by month" className="min-w-0">
        <h2 className="text-[0.9375rem]">Won month by month</h2>
        <p className="text-soft">The last twelve months{f.months[0]?.goal ? `. The line is the goal, ${eurShort(f.months[0].goal)} a month.` : ""}</p>
        <Months months={f.months} now={today} />
      </section>
      <section aria-label="The year in numbers" className="@4xl:border-l @4xl:pl-7">
        <h2 className="text-sm font-normal tracking-normal text-soft">Won in twelve months</h2>
        <Money cents={all} className="text-[2.125rem] leading-[1.15] font-semibold tracking-[-0.045em]" />
        <dl className="mt-4">
          {[
            ["Deals", <Count key="n" value={f.months.reduce((n, m) => n + m.deals, 0)} />],
            ["Best month", best?.won ? `${month(best.starts)}, ${eurShort(best.won)}` : "None yet"],
            ["Months on goal", `${reached} of ${f.months.length}`],
          ].map(([label, value]) => (
            <div key={label as string} className="flex h-11 items-center justify-between gap-3 border-t">
              <dt>{label}</dt>
              <dd className="font-semibold whitespace-nowrap">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** Two rows that belong together: a name, a bar, and what it says. */
const Row = ({ name, part, hue, children }: { name: string; part: number; hue: string; children: React.ReactNode }) => (
  <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5">
    <span className="truncate font-medium">{name}</span>
    <span className="text-right text-soft">{children}</span>
    <span className="col-span-2 h-2 overflow-hidden rounded-full bg-well">
      <span className={cn("block h-full origin-left rounded-full transition-[width] duration-700", hue)} style={{ width: `${Math.max(part * 100, part > 0 ? 1.5 : 0)}%` }} />
    </span>
  </li>
);

function Sources({ rows }: { rows: SourceRow[] }) {
  return (
    <ul className="mt-4 grid gap-4">
      {rows.map((s) => (
        <Row key={s.source} name={SOURCES[s.source]} part={s.rate / 10_000} hue="bg-main">
          <span title={`${s.won} won, ${s.lost} lost`}>{eurShort(s.cents)}</span> <b className="ml-2 inline-block w-10 text-ink">{percent(s.rate)}</b>
        </Row>
      ))}
    </ul>
  );
}

/** Why customers said no, most often first. */
export const whys = (deals: Deal[]) => {
  const all = new Map<string, { n: number; cents: number }>();
  for (const d of deals)
    if (d.stage === "lost") {
      const one = all.get(d.lostWhy ?? "Nobody wrote it down") ?? { n: 0, cents: 0 };
      all.set(d.lostWhy ?? "Nobody wrote it down", { n: one.n + 1, cents: one.cents + d.cents });
    }
  return [...all].map(([why, x]) => ({ why, ...x })).sort((a, b) => b.n - a.n || b.cents - a.cents);
};

function Whys({ deals }: { deals?: Deal[] }) {
  if (!deals) return <Wait rows={5} className="mt-3 h-8" />;
  const rows = whys(deals);
  if (!rows.length) return <Empty title="No deal was lost">Nobody said no in this quarter.</Empty>;
  return (
    <ul className="mt-4 grid gap-4">
      {rows.slice(0, 6).map((r) => (
        <Row key={r.why} name={r.why} part={r.n / rows[0].n} hue="bg-warn/55">
          {eurShort(r.cents)} <b className="ml-2 inline-block w-14 text-ink">{count(r.n, "deal")}</b>
        </Row>
      ))}
    </ul>
  );
}

const th = "h-9 pr-5 font-medium";

function Team({ f, label }: { f: Figures; label: string }) {
  const { person, manager } = useTeam();
  const { set } = useAddress();
  const rows = f.sellers.toSorted((a, b) => b.won - a.won);
  return (
    <section aria-label="The team" className="pt-5">
      <div className="pb-3">
        <h2 className="text-[0.9375rem]">The team</h2>
        <p className="text-soft">In {label}</p>
      </div>
      <Table
        label="The team"
        head={
          <>
            <th className={th}>Name</th>
            <th className={cn(th, "text-right")}>Won</th>
            <th className={cn(th, "@max-xl:hidden")}>Of the goal</th>
            <th className={cn(th, "text-right @max-3xl:hidden")}>Deals won</th>
            <th className={cn(th, "text-right @max-3xl:hidden")}>Lost</th>
            <th className={cn(th, "text-right")}>Win rate</th>
          </>
        }
      >
        {rows.map((s) => {
          const p = person(s.id);
          const part = share(s.won, s.quota);
          if (!p) return null;
          return (
            <Line key={s.id} className={manager ? undefined : "cursor-default"} onClick={manager ? () => set({ who: s.id }) : undefined}>
              <Cell>
                <span className="flex items-center gap-3">
                  <Face name={p.name} />
                  <span className="min-w-0 leading-tight">
                    {manager ? (
                      <button className="rounded font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50" title={`Only ${p.name}`}>
                        {p.name}
                      </button>
                    ) : (
                      <span className="font-medium">{p.name}</span>
                    )}
                    <span className="block truncate text-[0.8125rem] text-soft">{p.title}</span>
                  </span>
                </span>
              </Cell>
              <Cell className="text-right font-semibold">
                <span title={`of ${eur0(s.quota)}`}>{eur0(s.won)}</span>
              </Cell>
              <Cell className="w-1/3 @max-xl:hidden">
                <span className="flex items-center gap-3">
                  <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-well">
                    <span className="block h-full rounded-full bg-main" style={{ width: `${Math.min(100, part / 100)}%` }} />
                  </span>
                  <span className="w-10 text-right text-soft">{percent(part)}</span>
                </span>
              </Cell>
              <Cell className="text-right @max-3xl:hidden">{s.deals}</Cell>
              <Cell className="text-right text-soft @max-3xl:hidden">{s.lost}</Cell>
              <Cell className="text-right font-medium">{s.deals + s.lost ? percent(s.rate) : "None yet"}</Cell>
            </Line>
          );
        })}
      </Table>
    </section>
  );
}

export function ReportsView() {
  const { get, set } = useAddress();
  const { me, at, person, quarters } = useTeam();
  const who = useWho();
  const term = useQuarter(get);
  const ask = { who, quarter: term === quarters[0] ? undefined : term.starts };
  const { data, error, refetch } = useFiguresQuery(ask);
  const { data: deals } = useDealsQuery(ask);
  const f = data?.figures;
  const weak = f && leak(f.stages);
  const one = person(who);
  return (
    <>
      <Head
        title="Reports"
        right={
          <>
            <Whose />
            <QuarterPick value={term.starts} onChange={(quarter) => set({ quarter })} />
          </>
        }
      >
        {weak ? `${one ? (one.id === me.id ? "You lose" : `${first(one.name)} loses`) : "We lose"} the most deals at ${at(weak.stage).label}. Only ${percent(weak.onward)} go on from there.` : "\u00a0"}
      </Head>
      <div className="mt-6">
        {!f ? (
          error ? (
            <Trouble error={error} again={refetch} />
          ) : (
            <Wait rows={3} className="h-52" />
          )
        ) : (
          <>
            <Year f={f} />
            <Section title="How far deals come" note="Deals that began in the last twelve months. Those still open do not count as lost." className="mt-6">
              <River rows={f.stages} landed={f.landed} />
            </Section>
            <div className="bleed grid border-y @3xl:grid-cols-2 @3xl:divide-x @max-3xl:divide-y">
              <section aria-label="How customers find us" className="min-w-0 pt-5 pb-6 @3xl:pr-7">
                <h2 className="text-[0.9375rem]">How customers find us</h2>
                <p className="text-soft">How many of them buy, and for how much</p>
                <Sources rows={f.sources} />
              </section>
              <section aria-label="Why deals are lost" className="min-w-0 pt-5 pb-6 @3xl:pl-7">
                <h2 className="text-[0.9375rem]">Why deals are lost</h2>
                <p className="text-soft">In {term.label}</p>
                <Whys deals={deals} />
              </section>
            </div>
            {!who && <Team f={f} label={term.label} />}
          </>
        )}
      </div>
    </>
  );
}
