"use client";

import { cn } from "cn";
import Link from "next/link";
import SpringCheck from "@/components/bits/SpringCheck";
import { Face, Mark, NoFace } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { line, list, More, wide } from "@/components/lists";
import { Count, Money } from "@/components/num";
import { PeoplePick } from "@/components/people-pick";
import { QuarterPick, useQuarter } from "@/components/quarter-pick";
import { New } from "@/components/shell";
import { Empty, Head, Section, Trouble, Wait } from "@/components/state";
import { Spark, Trend } from "@/components/trend";
import { act } from "@/lib/act";
import { change } from "@/lib/chart";
import { addDays, clock, count, dated, eur0, eurShort, first, near, percent, share, when } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { Open, useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Event, Figures, Stat, Term } from "@/lib/types";
import { EVENTS, isOpen } from "@/lib/words";
import { useChangeTaskMutation, useContactsQuery, useDealsQuery, useEventsQuery, useFiguresQuery, useMailQuery, useTasksQuery } from "@/store/api";
import { Climb } from "./climb";

/** Four numbers with their last twelve weeks, and how they moved in 30 days. */
function Numbers({ f }: { f: Figures }) {
  const points = (s: Stat) => Math.round((s.value - s.before) / 100);
  const ago = "Than 30 days ago";
  const rows = [
    { name: "Open deals", stat: f.open, hue: "text-terms", big: <Money short cents={f.open.value} />, trend: <Trend by={change(f.open.value, f.open.before)} title={ago} /> },
    { name: "Deals we win", stat: f.winRate, hue: "text-good", big: <Count value={Math.round(f.winRate.value / 100)} suffix="%" />, trend: <Trend by={points(f.winRate)} unit=" points" title={ago} /> },
    { name: "Usual deal", stat: f.size, hue: "text-proposal", big: <Money short cents={f.size.value} />, trend: <Trend by={change(f.size.value, f.size.before)} title={ago} /> },
    { name: "Until signed", stat: f.cycle, hue: "text-qualified", big: <Count value={f.cycle.value} suffix=" days" />, trend: <Trend by={f.cycle.value - f.cycle.before} unit=" days" less title={ago} /> },
  ];
  return (
    <dl className="come -mx-(--pad) mt-5 grid grid-cols-2 border-y @2xl:grid-cols-4">
      {rows.map((r) => (
        <div key={r.name} className="px-4 py-3 even:border-l nth-[n+3]:border-t @max-2xl:odd:pl-(--pad) @2xl:border-l @2xl:px-5 @2xl:first:border-l-0 @2xl:first:pl-(--pad) @2xl:nth-[n+3]:border-t-0">
          <dt className="text-soft">{r.name}</dt>
          <dd className="flex items-end justify-between gap-2">
            <span className="grid">
              <span className="text-[1.4375rem] leading-tight font-semibold tracking-[-0.035em]">{r.big}</span>
              {r.trend}
            </span>
            <Spark run={r.stat.run} className={cn("mb-0.5 shrink @max-md:hidden", r.hue)} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Won({ f, now, term, today }: { f: Figures; now: boolean; term: Term; today: string }) {
  return (
    <section aria-label={now ? "Won this quarter" : `Won in ${term.label}`} className="come pt-5 pb-5" style={{ animationDelay: "60ms" }}>
      <h2 className="text-sm font-normal tracking-normal text-soft">{now ? "Won this quarter" : `Won in ${term.label}`}</h2>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <Money cents={f.won} className="text-[2.125rem] leading-[1.15] font-semibold tracking-[-0.045em]" />
        <p className="text-soft">
          {f.quota > 0 && <>{percent(share(f.won, f.quota))} of the goal, </>}
          {now ? (
            <>
              on course for <b className="text-ink">{eurShort(f.expected)}</b>
            </>
          ) : (
            count(f.wonDeals, "deal")
          )}
        </p>
        <Trend by={change(f.won, f.wonBefore)} title={`${eur0(f.wonBefore)} ${now ? "on this day last quarter" : "in the quarter before"}`} className="ml-auto max-sm:hidden" />
      </div>
      <Climb f={f} term={term} today={today} className="mt-1 aspect-auto h-52 w-full" />
    </section>
  );
}

/** What is planned next: the rest of today, or the next day that has something. */
function Plan({ events }: { events: Event[] }) {
  const { today, person } = useTeam();
  const now = new Date().toISOString();
  const coming = events.filter((e) => e.kind !== "focus" && e.endsAt > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const day = coming[0]?.startsAt.slice(0, 10);
  const all = coming.filter((e) => e.startsAt.startsWith(day));
  const shown = all.slice(0, 7);
  useOrder("Next talk", [...new Set(shown.flatMap((e) => (e.contact ? [`contact.${e.contact.id}`] : [])))], true);
  const title = !day || day === today ? "Today" : near(day, today);
  return (
    <section aria-label="What is planned" className="come" style={{ animationDelay: "120ms" }}>
      <div className="flex items-baseline justify-between pb-2.5">
        <h2 className="text-[0.9375rem] first-letter:uppercase">{title}</h2>
        {all.length > shown.length ? <More href={`/calendar?day=${day}`}>{all.length - shown.length} more in the calendar</More> : <span className="text-soft">{dated(day ?? today)}</span>}
      </div>
      {shown.map((e) => {
        const owner = person(e.ownerId);
        const inner = (
          <>
            <span className="w-10 font-semibold text-soft">{clock(e.startsAt)}</span>
            <span aria-hidden className={cn("h-[1.625rem] w-1 rounded-full", EVENTS[e.kind].hue)} />
            <span className="min-w-0 flex-1 truncate font-semibold">
              {e.title}
              <span className="block truncate text-[0.8125rem] leading-tight font-normal text-soft @xl:hidden">{e.contact?.account ?? e.place}</span>
            </span>
            <span className="flex w-44 items-center gap-2.5 @max-xl:hidden">
              {e.contact ? (
                <>
                  <Mark name={e.contact.account} className="size-[1.625rem]" />
                  <span className="truncate">{e.contact.account}</span>
                </>
              ) : (
                <span className="truncate text-soft">{e.place}</span>
              )}
            </span>
            {owner ? <Face name={owner.name} className="size-7" /> : <NoFace className="size-7" />}
          </>
        );
        return e.contact ? (
          <Open key={e.id} kind="contact" id={e.contact.id} className={wide} aria-label={`${clock(e.startsAt)}, ${e.title}, ${e.contact.name} of ${e.contact.account}`}>
            {inner}
          </Open>
        ) : (
          <Link key={e.id} href={`/calendar?day=${day}`} className={wide}>
            {inner}
          </Link>
        );
      })}
      {!shown.length && (
        <Empty title="Nothing is planned" className="bleed border-t">
          Meetings of the next days appear here.
        </Empty>
      )}
    </section>
  );
}

/** Customers with an open deal who lose their warmth. The ones who cooled the most in 30 days come first. */
function GoingCold({ who }: { who?: string }) {
  const { data } = useContactsQuery();
  const cooling = (data ?? [])
    .filter((c) => c.openDeals > 0 && (!who || c.ownerId === who) && c.warmth.score < 65)
    .sort((a, b) => a.warmth.score - a.warmth.before - (b.warmth.score - b.warmth.before));
  return (
    <Half title="Going cold" right={<More href="/contacts?heat=cold">All cold</More>}>
      {!data ? (
        <Wait rows={4} className="mt-3 h-9" />
      ) : cooling.length ? (
        <ul className={list}>
          {cooling.slice(0, 5).map((c) => (
            <li key={c.id}>
              <Open kind="contact" id={c.id} className={line}>
                <span className="relative">
                  <Face name={c.name} className="block size-9" />
                  <HeatDot score={c.warmth.score} className="absolute right-0 bottom-0 size-2.5 ring-2 ring-sheet" />
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">{c.account}</span>
                </span>
                <span className="text-right leading-tight">
                  <b className="block">{eurShort(c.openCents)}</b>
                  <span className="mt-0.5 block text-[0.8125rem] whitespace-nowrap text-soft">{c.warmth.quiet === null ? "never wrote" : `${c.warmth.quiet} days quiet`}</span>
                </span>
              </Open>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-soft">Everybody with an open deal is warm.</p>
      )}
    </Half>
  );
}

/** Customers who wrote and wait for an answer. */
function Letters({ who }: { who?: string }) {
  const { today } = useTeam();
  const { data } = useMailQuery({ who });
  const waiting = (data ?? []).filter((t) => t.theirs && !t.archived && !t.sleepsOn);
  return (
    <Half title="They wait for an answer" right={<More href="/inbox">All mail</More>}>
      {!data ? (
        <Wait rows={4} className="mt-3 h-9" />
      ) : waiting.length ? (
        <ul className={list}>
          {waiting.slice(0, 5).map((t) => (
            <li key={t.id}>
              <Link href={`/inbox?mail=${t.id}`} className={line}>
                <Face name={t.who.name} className="size-9" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-medium">{t.who.name}</span>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">{t.subject}</span>
                </span>
                <span className="text-[0.8125rem] whitespace-nowrap text-soft">{when(t.touchedAt, today)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-soft">Everybody has an answer.</p>
      )}
    </Half>
  );
}

const Half = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => (
  <section aria-label={title} className="min-w-0 py-5 @2xl:first:pr-6 @2xl:last:pl-6">
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-[0.9375rem]">{title}</h2>
      {right}
    </div>
    {children}
  </section>
);

/** What this person wanted to do until tomorrow. */
function ToDo({ who }: { who: string }) {
  const { today } = useTeam();
  const ink = useInk();
  const { data } = useTasksQuery({ who });
  const [change] = useChangeTaskMutation();
  const due = (data ?? []).filter((t) => (!t.doneAt && t.dueOn <= addDays(today, 1)) || t.doneAt?.slice(0, 10) === today).sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || a.dueOn.localeCompare(b.dueOn));
  return (
    <Section title="To do" right={<More href="/tasks">All tasks</More>} className="pb-0">
      {data && !due.length ? (
        <p className="mt-1 mb-6 text-soft">Nothing is due until tomorrow.</p>
      ) : (
        <ul className="mt-3">
          {due.slice(0, 6).map((t) => (
            <li key={t.id} className={cn(wide, "hover:bg-transparent")}>
              <SpringCheck checked={!!t.doneAt} onChange={(done) => void act(change({ id: t.id, done }))} label="" ariaLabel={t.text} color={ink.soft} fillColor={ink.go} checkColor={ink.onGo} boxSize={18} boxRadius={6} />
              <span className={cn("min-w-0 flex-1 truncate font-medium", t.doneAt && "text-soft line-through")}>{t.text}</span>
              {t.who && (
                <Open kind="contact" id={t.who.id} className="flex items-center gap-2 rounded-md text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 @max-xl:hidden">
                  <Mark name={t.who.account} className="size-5" />
                  {t.who.account}
                </Open>
              )}
              <span className={cn("w-20 text-right whitespace-nowrap", !t.doneAt && t.dueOn < today ? "text-amber-ink" : "text-soft")}>{near(t.dueOn, today)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** For the manager: how far everybody is. */
function Crew({ f }: { f: Figures }) {
  const { person } = useTeam();
  const { set } = useAddress();
  const rows = f.sellers.toSorted((a, b) => b.won / (b.quota || 1) - a.won / (a.quota || 1));
  return (
    <Section title="The team" note="What is won, and what is nearly agreed" right={<More href="/pipeline?look=forecast">Forecast</More>} className="pb-0">
      <ul className="mt-3">
        {rows.map((s) => {
          const p = person(s.id);
          const [won, more] = [share(s.won, s.quota), share(s.commit, s.quota)];
          if (!p) return null;
          return (
            <li key={s.id}>
              <button onClick={() => set({ who: s.id })} className={cn(wide, "w-[calc(100%+var(--pad)*2)] text-left")}>
                <Face name={p.name} />
                <span className="w-32 truncate font-medium">{p.name}</span>
                <span className="flex h-2 flex-1 overflow-hidden rounded-full bg-well" title={`${eur0(s.won)} won, ${eur0(s.commit)} nearly agreed, of ${eur0(s.quota)}`}>
                  <span className="h-full rounded-full bg-main" style={{ width: `${Math.min(100, won / 100)}%` }} />
                  <span className="hatch h-full" style={{ width: `${Math.min(Math.max(0, 100 - won / 100), more / 100)}%` }} />
                </span>
                <span className="w-16 text-right text-soft @max-md:hidden">{eurShort(s.won)}</span>
                <b className="w-11 text-right">{percent(won)}</b>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const hello = () => {
  const h = new Date().getHours();
  return h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export function Today() {
  const { get, set } = useAddress();
  const { me, manager, today, mine, person, quarters } = useTeam();
  const term = useQuarter(get);
  const now = term === quarters[0];
  const who = manager ? get("who") : mine;
  const { data, error, refetch } = useFiguresQuery({ who, quarter: now ? undefined : term.starts });
  const { data: events = [] } = useEventsQuery({ from: today, to: addDays(today, 6) });
  const { data: deals } = useDealsQuery({ who });
  const f = data?.figures;
  const late = deals?.filter((d) => isOpen(d.stage) && d.late).length ?? 0;
  const one = manager ? person(who) : undefined;

  return (
    <>
      <Head
        title={one ? `${first(one.name)}'s quarter` : `${hello()}, ${first(me.name)}`}
        right={
          <>
            {manager && <PeoplePick who={who} onChange={(v) => set({ who: v })} />}
            <QuarterPick value={term.starts} onChange={(quarter) => set({ quarter })} />
            <span className="max-lg:hidden">
              <New />
            </span>
          </>
        }
      >
        {f ? (now ? `${count(f.daysLeft, "day")} left in ${term.label}${late ? `, and ${count(late, "deal")} ${late === 1 ? "is" : "are"} past the closing date` : ""}.` : `${term.label}, ${term.span}.`) : "\u00a0"}
      </Head>
      {f ? (
        <>
          <Numbers f={f} />
          <Won f={f} now={now} term={term} today={today} />
          <Plan events={events.filter((e) => !who || !e.ownerId || e.ownerId === who)} />
          <div className="bleed grid border-t @2xl:grid-cols-2 @2xl:divide-x @max-2xl:divide-y">
            <Letters who={who} />
            <GoingCold who={who} />
          </div>
          {who ? <ToDo who={who} /> : <Crew f={f} />}
        </>
      ) : error ? (
        <div className="mt-6">
          <Trouble error={error} again={refetch} />
        </div>
      ) : (
        <div className="mt-6">
          <Wait rows={3} className="h-44" />
        </div>
      )}
    </>
  );
}
