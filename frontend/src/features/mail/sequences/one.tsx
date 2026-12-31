"use client";

import { ArrowDown01Icon, ArrowLeft01Icon, Cancel01Icon, PauseIcon, PlayIcon, UserAdd01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { Chip, Empty, Section, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { act } from "@/lib/act";
import { count, near, percent, share } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { Open, useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { SequenceStep, Tally } from "@/lib/types";
import { STEPS, WAYS } from "@/lib/words";
import { useSequenceQuery, useSetFlowMutation, useTakeOutMutation } from "@/store/api";
import { Enrol } from "./enrol";
import { Running } from ".";

const HUE = { email: "bg-[#ffe1ec] text-[#c4276a] dark:bg-[#3d1a2a] dark:text-[#ff9dc3]", call: "bg-good-soft text-good-ink", task: "bg-cold-soft text-cold-ink" };

/** How one subject did. The better one of two is blue. */
function Subject({ letter, title, t, wins }: { letter?: string; title: string; t: Tally; wins: boolean }) {
  const rate = share(t.answered, t.sent);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5">
      <p className="min-w-0">
        {letter && <span className={cn("mr-2 inline-grid size-5 place-items-center rounded-md text-xs font-semibold", wins ? "bg-go text-on-go" : "bg-well text-soft")}>{letter}</span>}
        <span className="font-medium">{title}</span>
      </p>
      <p className="text-right whitespace-nowrap">
        <b>{t.sent ? percent(rate) : "0%"}</b> <span className="text-soft">answered</span>
      </p>
      <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-groove">
        <motion.span className={cn("block h-full rounded-full", wins ? "bg-main" : "bg-lead")} initial={{ width: 0 }} animate={{ width: percent(rate) }} transition={{ duration: 0.7, ease: "easeOut" }} />
      </span>
      <p className="col-span-2 text-[0.8125rem] text-soft">
        {count(t.sent, "mail")} out, {t.opened} opened, {t.answered} answered
      </p>
    </div>
  );
}

function Step({ step: s, last }: { step: SequenceStep; last: boolean }) {
  const [open, show] = useState(false);
  const mail = s.kind === "email";
  // Two subjects are only better or worse when some mails went out.
  const [a, b] = [share(s.a.answered, s.a.sent), share(s.b.answered, s.b.sent)];
  return (
    <li className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0">
      {!last && <span aria-hidden className="absolute top-10 bottom-1 left-[1.0625rem] w-px bg-line" />}
      <span className={cn("grid size-9 place-items-center rounded-xl", HUE[s.kind])}>
        <Icon of={STEPS[s.kind].icon} />
      </span>
      <div className="min-w-0">
        <p className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 text-soft">
          <b className="text-ink">{s.day === 0 ? "On the first day" : `After ${count(s.day, "working day")}`}</b>
          {STEPS[s.kind].label}
          {s.waiting > 0 && <Chip className="ml-auto">{count(s.waiting, "person waits", "people wait")}</Chip>}
        </p>
        <div className="mt-1 grid gap-4">
          {mail ? (
            <>
              <Subject letter={s.titleB ? "A" : undefined} title={s.title} t={s.titleB ? s.a : s.all} wins={!s.titleB || a >= b} />
              {s.titleB && <Subject letter="B" title={s.titleB} t={s.b} wins={b > a} />}
            </>
          ) : (
            <p className="font-medium">
              {s.title}
              {s.all.sent > 0 && <span className="font-normal text-soft">, done for {s.all.sent}</span>}
            </p>
          )}
          {s.text && (
            <div>
              <button aria-expanded={open} onClick={() => show(!open)} className="flex items-center gap-1 rounded-md text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
                {mail ? "Read the mail" : "Read the note"}
                <Icon of={ArrowDown01Icon} className={cn("size-4 transition-transform", open && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                    <p className="mt-2 max-w-[60ch] rounded-xl bg-well p-4 leading-[1.55] whitespace-pre-line">{s.text}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function SequenceView({ id }: { id: string }) {
  const { set } = useAddress();
  const { person, today } = useTeam();
  const { currentData: data, error, refetch } = useSequenceQuery(id);
  const [flow, { isLoading }] = useSetFlowMutation();
  const [takeOut] = useTakeOutMutation();
  const [adding, add] = useState(false);
  useOrder("Person", (data?.people ?? []).map((p) => `contact.${p.who.id}`));
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} className="h-24" />;
  const { sequence: s, steps, people, mayChange } = data;
  const owner = person(s.ownerId);
  const on = s.state === "active";
  const numbers = [
    ["On the way", s.running],
    ["Answered", s.answered],
    ["Met us", s.booked],
    ["Mails out", s.mails.sent],
  ] as const;
  return (
    <div className="grid grid-cols-1 gap-5">
      <button onClick={() => set({ sequence: null }, "push")} className="-ml-1 flex w-fit items-center gap-1 rounded-md pr-1.5 font-medium text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
        <Icon of={ArrowLeft01Icon} className="size-4" />
        All sequences
      </button>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex flex-wrap items-center gap-3 text-xl tracking-[-0.025em]">
            {s.name}
            <Running state={s.state} />
          </h2>
          <p className="mt-1 text-soft">
            {count(s.steps, "step")} in {count(s.days, "working day")}
            {owner && `, by ${owner.name}`}. It stops for everybody who answers.
          </p>
        </div>
        {mayChange && (
          <div className="flex gap-2">
            <Button variant="outline" disabled={isLoading} onClick={() => void act(flow({ id, state: on ? "paused" : "active" }), on ? "It is stopped. Nobody gets the next step." : "It runs again.")}>
              <Icon of={on ? PauseIcon : PlayIcon} />
              {on ? "Stop it" : "Let it run"}
            </Button>
            <Button onClick={() => add(true)}>
              <Icon of={UserAdd01Icon} />
              Add people
            </Button>
          </div>
        )}
      </div>
      <dl className="bleed grid grid-cols-2 border-t px-0! @2xl:grid-cols-4">
        {numbers.map(([label, n], i) => (
          <div key={label} className={cn("px-(--pad) py-3.5 @2xl:border-l @2xl:px-5 @2xl:first:border-0 @2xl:first:pl-(--pad)", i % 2 && "@max-2xl:border-l", i > 1 && "@max-2xl:border-t")}>
            <dt className="text-soft">{label}</dt>
            <dd className="text-[1.375rem] leading-tight font-semibold tracking-[-0.035em]">{n}</dd>
          </div>
        ))}
      </dl>
      <div className="bleed grid grid-cols-1 border-t px-0! @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="Steps" className="min-w-0 px-(--pad) py-5">
          <h3 className="mb-4 text-[0.9375rem]">What happens</h3>
          <ol>
            {steps.map((step, i) => (
              <Step key={step.id} step={step} last={i === steps.length - 1} />
            ))}
          </ol>
        </section>
        <Section title="Who is in it" note={count(people.length, "person", "people")} className="mx-0! @4xl:border-t-0 @4xl:border-l">
          {people.length ? (
            <ul className="mt-2 grid">
              {people.map((p) => (
                <li key={p.who.id} className="group flex items-center gap-2">
                  <Open kind="contact" id={p.who.id} className="-ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-picked">
                    <Face name={p.who.name} className="size-9" />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate font-medium">{p.who.name}</span>
                      <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">
                        {p.nextOn ? `step ${p.done + 1} of ${steps.length} ${near(p.nextOn, today)}` : p.who.account}
                      </span>
                    </span>
                    <Chip className={WAYS[p.state].chip}>{WAYS[p.state].label}</Chip>
                  </Open>
                  {mayChange && p.state === "running" && (
                    <Button variant="ghost" size="icon-xs" aria-label={`Take ${p.who.name} out`} title="Take out" className="-mr-1 text-soft" onClick={() => void act(takeOut({ id, contact: p.who.id }), `${p.who.name} gets no more steps.`)}>
                      <Icon of={Cancel01Icon} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nobody is in it">Add people, and the first step runs today.</Empty>
          )}
        </Section>
      </div>
      <Enrol id={id} name={s.name} inside={people.map((p) => p.who.id)} open={adding} onClose={() => add(false)} />
    </div>
  );
}
