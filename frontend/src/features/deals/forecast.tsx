"use client";

import { cn } from "cn";
import { useState } from "react";
import { Face } from "@/components/face";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { DealRows } from "@/components/lists";
import { MoneyInput } from "@/components/money";
import { Money } from "@/components/num";
import { Card, Empty, Trouble, Wait } from "@/components/state";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { count, eur0, eurShort, near, percent, share } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useOrder } from "@/lib/record";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { Deal, Figures, Promise as Word } from "@/lib/types";
import { isOpen } from "@/lib/words";
import { useFiguresQuery, usePromiseMutation } from "@/store/api";
import { QUIET } from "./card";
import { Key, WeeksAhead } from "./weeks";

/** One bar from nothing to the goal: what is sure, what is nearly sure, and the gap that is left. */
function Sum({ f }: { f: Figures }) {
  const gap = f.quota - f.won - f.commit;
  const rows = [
    ["won", "Won", f.won],
    ["commit", "Nearly agreed", f.commit],
    ["best", "Possible", f.best],
  ] as const;
  return (
    <section aria-label="What the quarter will bring" className="@4xl:border-l @4xl:pl-7">
      <h2 className="text-sm font-normal tracking-normal text-soft">The forecast counts on</h2>
      <Money cents={f.expected} className="text-[2.125rem] leading-[1.15] font-semibold tracking-[-0.045em]" />
      <p className="mt-1 text-soft">
        {f.quota > 0 ? `${percent(share(f.expected, f.quota))} of the goal. ` : ""}
        {gap > 0 ? `${eur0(gap)} still has to come from deals that are only possible.` : "What is won and nearly agreed is enough for the goal."}
      </p>
      <dl className="mt-4">
        {rows.map(([k, label, cents]) => (
          <div key={k} className="flex h-11 items-center justify-between gap-3 border-t">
            <dt className="flex items-center gap-2.5">
              <Key of={k} />
              {label}
            </dt>
            <dd className="font-semibold">
              <Money cents={cents} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** What everybody has, and what they say they will bring. A promise that is higher than all their deals stands out. */
function Everybody({ f, promises }: { f: Figures; promises: Word[] }) {
  const { person, today } = useTeam();
  const { set } = useAddress();
  const rows = f.sellers.toSorted((a, b) => b.quota - a.quota);
  return (
    <Card title="What everybody says" note="Their deals, and the number they give their word for">
      <ul className="mt-3 grid">
        {rows.map((s) => {
          const p = person(s.id);
          const word = promises.find((w) => w.personId === s.id);
          if (!p) return null;
          const all = s.won + s.commit + s.best;
          const top = Math.max(s.quota, all, word?.cents ?? 0) || 1;
          const wide = (c: number) => `${(c / top) * 100}%`;
          const brave = !!word && word.cents > all;
          return (
            <li key={s.id} className="border-t py-3.5 first:border-0 first:pt-1.5 last:pb-0">
              <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3">
                <button aria-label={`Only ${p.name}`} title={`Only ${p.name}`} onClick={() => set({ who: s.id })} className="rounded-full ring-main outline-none hover:ring-3 focus-visible:ring-3">
                  <Face name={p.name} className="block size-9" />
                </button>
                <div className="min-w-0 leading-tight">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-[0.8125rem] text-soft">
                    {eurShort(s.won)} of {eurShort(s.quota)} won
                  </p>
                </div>
                <div className="text-right leading-tight">
                  <p className="font-semibold">{word ? eur0(word.cents) : <span className="font-normal text-soft">No word yet</span>}</p>
                  {word && <p className={cn("text-[0.8125rem]", brave ? "text-amber-ink" : "text-soft")}>{brave ? "more than all their deals" : `said ${near(word.at.slice(0, 10), today)}`}</p>}
                </div>
              </div>
              <div className="relative mt-3 ml-12 flex h-2 gap-0.5 rounded-full bg-well">
                <span className="h-full rounded-full bg-ridge-1" style={{ width: wide(s.won) }} title={`${eur0(s.won)} won`} />
                <span className="h-full rounded-full bg-ridge-2" style={{ width: wide(s.commit) }} title={`${eur0(s.commit)} nearly agreed`} />
                <span className="hatch h-full rounded-full" style={{ width: wide(s.best) }} title={`${eur0(s.best)} possible`} />
                {word && <span aria-hidden className="absolute -top-1 -bottom-1 w-1 -translate-x-1/2 rounded-full bg-ink ring-2 ring-sheet" style={{ left: wide(word.cents) }} />}
              </div>
              {word?.note && <p className="mt-2 ml-12 text-[0.8125rem] text-soft">{word.note}</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 border-t pt-4 text-[0.8125rem] text-soft">
        <span className="flex items-center gap-2">
          <Key of="won" /> Won
        </span>
        <span className="flex items-center gap-2">
          <Key of="commit" /> Nearly agreed
        </span>
        <span className="flex items-center gap-2">
          <Key of="best" /> Possible
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-4 w-1 rounded-full bg-ink" /> What they say
        </span>
      </p>
    </Card>
  );
}

/** A rep gives the number they stand for. */
function MyWord({ mine, start }: { mine?: Word; start: number }) {
  const [save, { isLoading, error }] = usePromiseMutation();
  const [cents, setCents] = useState(mine?.cents ?? start);
  const [note, setNote] = useState(mine?.note ?? "");
  return (
    <Card title="What will you bring?" note="The number you give your word for">
      <form
        className="mt-4 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void act(save({ cents, note }), "Everybody can see your number now.");
        }}
      >
        <Field label="In this quarter" error={errorOf(error, "cents")}>
          {(p) => <MoneyInput {...p} value={cents} onChange={setCents} />}
        </Field>
        <Field label="What it stands on" error={errorOf(error, "note")}>
          {(p) => <Input {...p} maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Two signatures before Christmas" />}
        </Field>
        <Finish error={error} fields={["cents", "note"]} busy={isLoading} ready={cents !== mine?.cents || note !== mine?.note}>
          {mine ? "Change it" : "Say it"}
        </Finish>
      </form>
    </Card>
  );
}

export function Forecast({ who, deals }: { who?: string; deals: Deal[] }) {
  const { me, quarters } = useTeam();
  const { data, error, refetch } = useFiguresQuery({ who });
  // Money the forecast counts on, although the deal does not look like it.
  const shaky = deals.filter((d) => isOpen(d.stage) && d.closesOn <= quarters[0].ends && (d.late || d.quiet >= QUIET || d.warmth < 35)).sort((a, b) => b.weighted - a.weighted);
  useOrder("Deal", shaky.map((d) => `deal.${d.id}`));
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={2} className="h-64" />;
  const { figures: f, promises, term } = data;
  const mine = me.sells && who === me.id;
  return (
    <>
      <div className="grid items-start gap-x-7 gap-y-6 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="How high the quarter can climb">
          <h2 className="text-[0.9375rem]">How high the quarter can climb</h2>
          <p className="text-soft">
            {term.label}, with {count(f.daysLeft, "day")} left
          </p>
          <WeeksAhead f={f} />
        </section>
        <Sum f={f} />
      </div>
      <div className="grid items-start gap-4 @4xl:grid-cols-[3fr_2fr]">
        <Everybody f={f} promises={promises} />
        <div className="grid gap-4">
          {mine && <MyWord key={promises.find((p) => p.personId === me.id)?.at} mine={promises.find((p) => p.personId === me.id)} start={f.won + f.commit} />}
          <Card title="Look at these again" note={shaky.length ? "They should close this quarter, but they are late, cold or quiet" : undefined}>
            {shaky.length ? (
              <DealRows deals={shaky.slice(0, 6)} company />
            ) : (
              <Empty title="Everything looks sound" className="px-0 py-6">
                Every deal of this quarter is on time, and somebody talked to the customer.
              </Empty>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
