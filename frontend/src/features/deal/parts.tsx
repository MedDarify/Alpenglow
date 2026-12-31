"use client";

import { Calendar03Icon, ChampionIcon, CheckmarkCircle02Icon, File02Icon, IdeaIcon, Mail01Icon, MoreHorizontalIcon, PencilEdit02Icon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ClickSpark from "@/components/bits/ClickSpark";
import HoldButton from "@/components/bits/HoldButton";
import { Face, Mark } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Facts, line, list } from "@/components/lists";
import { Money } from "@/components/num";
import { StageSteps, StageTag } from "@/components/stage";
import { Chip } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { act } from "@/lib/act";
import { eur, eur0, first, long, near, short, times } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Act, DealPage, Stage } from "@/lib/types";
import { isOpen, PARTS, QUOTES, SOURCES } from "@/lib/words";
import { useAddQuoteMutation, useMoveDealMutation } from "@/store/api";
import { EditDeal } from "./edit";
import { Lost } from "./lost";
import { EditPeople } from "./people";

/** Whose deal it is, what it is worth, and the way it has gone. */
export function DealTop({ page, big }: { page: DealPage; big?: boolean }) {
  const { deal: d, mayChange } = page;
  const { manager, today, at } = useTeam();
  const { set } = useAddress();
  const ink = useInk();
  const [move, { isLoading }] = useMoveDealMutation();
  const [window, show] = useState<"edit" | "lost" | null>(null);
  const Name = big ? "h1" : "h2";
  const open = isOpen(d.stage);
  const go = (to: Stage, done?: string) => act(move({ id: d.id, from: d.stage, to }), done);
  return (
    <header className="grid gap-4">
      <div className="flex items-start gap-3.5">
        <Mark name={d.account} className="size-12" />
        <div className="min-w-0 flex-1">
          <Name className="text-[1.3125rem] leading-tight tracking-[-0.025em]">{d.name}</Name>
          <p className="mt-0.5 text-soft">
            <Open kind="company" id={d.accountId} className="rounded-sm underline-offset-3 outline-none hover:text-ink hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              {d.account}
            </Open>
            , deal {d.number}
          </p>
        </div>
        {mayChange && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="More" />}>
              <Icon of={MoreHorizontalIcon} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {open && (
                <DropdownMenuItem onClick={() => show("edit")}>
                  <Icon of={PencilEdit02Icon} className="text-soft" />
                  Change
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => set({ new: "mail", contact: d.contactId, deal: d.id }, "push")}>
                <Icon of={Mail01Icon} className="text-soft" />
                Write to {first(d.contact)}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => set({ new: "event", contact: d.contactId, deal: d.id }, "push")}>
                <Icon of={Calendar03Icon} className="text-soft" />
                Plan a meeting
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => set({ new: "task", contact: d.contactId, deal: d.id }, "push")}>
                <Icon of={CheckmarkCircle02Icon} className="text-soft" />
                Add a task
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <Money cents={d.cents} className="text-[1.875rem] leading-none font-semibold tracking-[-0.045em]" />
        {open ? (
          <span className={cn(d.late ? "text-amber-ink" : "text-soft")}>
            {d.late ? "should have closed" : "should close"} {near(d.closesOn, today)}
          </span>
        ) : (
          <StageTag stage={d.stage} />
        )}
      </div>
      {open ? (
        <>
          <StageSteps stage={d.stage} onPick={mayChange && !isLoading ? (to) => void go(to) : undefined} />
          {mayChange && (
            <div className="flex flex-wrap items-center gap-2">
              <ClickSpark sparkColor={[ink.main, ink.glow, ink.amber]} sparkCount={14} sparkRadius={46} sparkSize={13} className="w-auto!">
                <HoldButton
                  size="sm"
                  radius={10}
                  backgroundColor={ink.go}
                  textColor={ink.onGo}
                  fillColor={ink.good}
                  fillTextColor={ink.dark ? "#06281b" : "#ffffff"}
                  holdTime={1000}
                  icon={<Icon of={ChampionIcon} className="size-4" />}
                  doneIcon={<Icon of={ChampionIcon} className="size-4" />}
                  doneLabel="Won"
                  onHold={() => void go("won", `${d.account} is won. ${eur(d.cents)} is booked.`)}
                >
                  Hold to win
                </HoldButton>
              </ClickSpark>
              <Button variant="outline" onClick={() => show("lost")}>
                It is lost
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className={cn("rounded-xl px-3.5 py-3", d.stage === "won" ? "bg-good-soft text-good-ink" : "bg-warn-soft text-warn-ink")}>
          <p className="font-semibold">
            {at(d.stage).label} on {long(d.closedOn!)}
          </p>
          {d.lostWhy && <p className="mt-0.5 text-ink">{d.lostWhy}</p>}
          {manager && (
            <button disabled={isLoading} onClick={() => void go("terms", `${d.account} is open again.`)} className="mt-1 rounded-sm font-medium underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              Open it again
            </button>
          )}
        </div>
      )}
      <EditDeal page={page} open={window === "edit"} onClose={() => show(null)} />
      <Lost deal={window === "lost" ? d : null} onClose={() => show(null)} />
    </header>
  );
}

/** Makes the first version of a quote and opens it. */
function useNewQuote(deal: string) {
  const router = useRouter();
  const [add, { isLoading }] = useAddQuoteMutation();
  const make = async () => {
    const made = add({ deal, note: "" });
    if (await act(made)) router.push(`/quotes/${(await made.unwrap()).quote.id}`);
  };
  return { make, isLoading };
}

const DO: Record<Exclude<Act, "none">, [string, IconSvgElement]> = {
  write: ["Write it", Mail01Icon],
  quote: ["Go to the quote", File02Icon],
  people: ["Say who does what", UserMultiple02Icon],
  date: ["Pick a new date", Calendar03Icon],
  meet: ["Plan it", Calendar03Icon],
};

/** The one thing that would help this deal most, and a button that does it. */
export function AdviceBox({ page }: { page: DealPage }) {
  const { deal: d, advice: a, people, quote, mayChange } = page;
  const { set } = useAddress();
  const router = useRouter();
  const { make, isLoading } = useNewQuote(d.id);
  const [window, show] = useState<"date" | "people" | null>(null);
  // The draft is for the person whose first name is in the title.
  const to = people.find((p) => a.title.split(" ").includes(first(p.who.name)))?.who.id ?? d.contactId;
  const run = () => {
    if (a.act === "write") set({ new: "mail", contact: to, deal: d.id, draft: "1" }, "push");
    else if (a.act === "meet") set({ new: "event", contact: to, deal: d.id }, "push");
    else if (a.act === "quote" && quote) router.push(`/quotes/${quote.id}`);
    else if (a.act === "quote") void make();
    else if (a.act !== "none") show(a.act);
  };
  if (!isOpen(d.stage)) return null;
  const [label, icon] = a.act === "none" ? [] : a.act === "quote" && !quote ? ["Make the quote", File02Icon] : DO[a.act];
  return (
    <section aria-label="What helps now" className="rounded-2xl bg-tint p-4">
      <div className="flex gap-3">
        <Icon of={a.act === "none" ? CheckmarkCircle02Icon : IdeaIcon} className="mt-px text-main" />
        <div>
          <h2 className="text-[0.9375rem]">{a.title}</h2>
          <p className="mt-0.5">{a.text}</p>
          {label && icon && mayChange && (
            <Button size="sm" className="mt-3" disabled={isLoading} onClick={run}>
              <Icon of={icon} />
              {label}
            </Button>
          )}
        </div>
      </div>
      <EditDeal page={page} open={window === "date"} onClose={() => show(null)} />
      <EditPeople page={page} open={window === "people"} onClose={() => show(null)} />
    </section>
  );
}

export function PeopleBox({ page }: { page: DealPage }) {
  const [editing, edit] = useState(false);
  return (
    <section aria-label="People in this deal">
      <div className="flex items-center justify-between">
        <h2 className="text-[0.9375rem]">Who is in it</h2>
        {page.mayChange && isOpen(page.deal.stage) && (
          <Button variant="secondary" size="xs" onClick={() => edit(true)}>
            Change
          </Button>
        )}
      </div>
      <ul className={cn(list, "mt-1")}>
        {page.people.map(({ who, part, warmth }) => (
          <li key={who.id}>
            <Open kind="contact" id={who.id} className={line}>
              <Face name={who.name} className="size-9" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">{who.name}</span>
                <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">{who.job}</span>
              </span>
              <Chip className="font-normal">{PARTS[part]}</Chip>
              <HeatDot score={warmth} />
            </Open>
          </li>
        ))}
      </ul>
      <EditPeople page={page} open={editing} onClose={() => edit(false)} />
    </section>
  );
}

/** Where the quote is, and what happened with it. */
export function QuoteBox({ page: { deal: d, quote: q, mayChange } }: { page: DealPage }) {
  const { today } = useTeam();
  const { make, isLoading } = useNewQuote(d.id);
  if (!q)
    return mayChange && isOpen(d.stage) ? (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-ink/15 p-3.5">
        <p className="text-soft">There is no quote yet.</p>
        <Button variant="outline" size="sm" disabled={isLoading} onClick={() => void make()}>
          <Icon of={File02Icon} />
          Make a quote
        </Button>
      </div>
    ) : null;
  const seen = q.seen ? `opened ${times(q.seen)}, last ${near(q.seenAt!.slice(0, 10), today)}` : "nobody opened it yet";
  return (
    <section aria-label="The quote" className="rounded-2xl border p-3.5">
      <div className="flex items-start gap-3">
        <span className="grid size-[2.125rem] shrink-0 place-items-center rounded-[28%] bg-[#e3d8ff] text-[#6b3fd4]">
          <Icon of={File02Icon} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-sm">Quote, version {q.version}</h2>
          <p className="mt-1 text-[0.8125rem] text-soft">
            {q.state === "sent" ? `Sent ${near(q.sentAt!.slice(0, 10), today)}, ${seen}.` : q.signedAt ? `${q.signedName} signed ${near(q.signedAt.slice(0, 10), today)}.` : `Good until ${short(q.validUntil)}.`}
          </p>
        </div>
        <div className="grid justify-items-end gap-1">
          <b className="tracking-[-0.02em]">{eur(q.total)}</b>
          <Chip className={cn("h-5 px-1.5 text-xs", QUOTES[q.state].chip)}>{QUOTES[q.state].short}</Chip>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link href={`/quotes/${q.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
          {mayChange && q.state === "draft" ? "Work on it" : "Open it"}
        </Link>
        <a href={`/api/quotes/${q.id}/pdf`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
          PDF
        </a>
      </div>
    </section>
  );
}

export function DealFacts({ page: { deal: d } }: { page: DealPage }) {
  const { person, at } = useTeam();
  const owner = person(d.ownerId);
  return (
    <section aria-label="Good to know">
      <h2 className="text-[0.9375rem]">Good to know</h2>
      <Facts
        rows={[
          ...(isOpen(d.stage) ? ([["Closes", long(d.closesOn)], ["Forecast counts on", `${eur0(d.weighted)}, ${at(d.stage).chance}%`], ["Last word", d.quiet === 0 ? "today" : d.quiet === 1 ? "yesterday" : `${d.quiet} days ago`]] as [string, React.ReactNode][]) : []),
          ["Looked after by", <span key="o" className="inline-flex items-center gap-2">{owner && <Face name={owner.name} className="size-5" />}{owner?.name}</span>],
          ["How they came", SOURCES[d.source]],
          ["Open since", long(d.madeOn)],
        ]}
      />
    </section>
  );
}
