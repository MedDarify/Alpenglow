"use client";

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import Link from "next/link";
import { Face, Mark } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { StageTag } from "@/components/stage";
import { eurShort, near, when } from "@/lib/format";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Contact, Deal, Thread } from "@/lib/types";
import { isOpen } from "@/lib/words";

/** One line of a short list, inside a panel. */
export const line = "-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-picked";
export const list = "mt-2 -mb-1 grid grid-cols-1";
/** One line of a view, from edge to edge. */
export const wide = "bleed flex min-h-12 items-center gap-3.5 border-t py-1.5 outline-none transition-colors hover:bg-well/70 focus-visible:bg-well aria-[current]:bg-picked data-now:bg-picked";
/** A quiet link at the right of a heading. */
export const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="shrink-0 rounded-md text-soft underline-offset-4 outline-none hover:text-ink hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
    {children}
  </Link>
);

/** Deals in narrow places. With `company` they say whose they are. */
export function DealRows({ deals, company }: { deals: Deal[]; company?: boolean }) {
  const { at, today } = useTeam();
  return (
    <ul className={list}>
      {deals.map((d) => (
        <li key={d.id}>
          <Open kind="deal" id={d.id} className={line}>
            {company && <Mark name={d.account} className="size-8" />}
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-medium">{company ? `${d.account}, ${d.name}` : d.name}</span>
              <span className={cn("mt-0.5 block truncate text-[0.8125rem]", d.late ? "text-amber-ink" : "text-soft")}>
                {isOpen(d.stage) ? (d.late ? "should have closed " : "closes ") : `${at(d.stage).label.toLowerCase()} `}
                {near(d.closedOn ?? d.closesOn, today)}
              </span>
            </span>
            <span className="grid justify-items-end gap-0.5 leading-tight">
              <b>{eurShort(d.cents)}</b>
              <StageTag stage={d.stage} className="gap-1.5 text-[0.8125rem] font-normal text-soft" />
            </span>
          </Open>
        </li>
      ))}
    </ul>
  );
}

export function ThreadRows({ threads }: { threads: Thread[] }) {
  const { today } = useTeam();
  return (
    <ul className={list}>
      {threads.map((t) => (
        <li key={t.id}>
          <Link href={`/inbox?mail=${t.id}`} className={line}>
            <span className="min-w-0 flex-1 leading-tight">
              <span className={cn("block truncate", t.unread ? "font-semibold" : "font-medium")}>{t.subject}</span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">
                {t.theirs ? "" : "We: "}
                {t.last}
              </span>
            </span>
            <span className="shrink-0 self-start pt-px text-[0.8125rem] text-soft">{when(t.touchedAt, today)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const ContactRows = ({ contacts }: { contacts: Contact[] }) => (
  <ul className={list}>
    {contacts.map((c) => (
      <li key={c.id}>
        <Open kind="contact" id={c.id} className={line}>
          <Face name={c.name} className="size-9" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-medium">{c.name}</span>
            <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">{c.job}</span>
          </span>
          <span className="flex items-center gap-2 font-medium">
            <HeatDot score={c.warmth.score} />
            {c.warmth.score}
          </span>
        </Open>
      </li>
    ))}
  </ul>
);

/** Names on the left, what they are on the right. */
export const Facts = ({ rows, className }: { rows: [string, React.ReactNode][]; className?: string }) => (
  <dl className={cn("mt-2 grid", className)}>
    {rows.map(([name, value]) => (
      <div key={name} className="flex min-h-9 items-center justify-between gap-4 border-b py-1 last:border-0">
        <dt className="shrink-0 text-soft">{name}</dt>
        <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
      </div>
    ))}
  </dl>
);

/** The way back to the list, above the name of what is open. */
export const Back = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="-ml-1 flex w-fit items-center gap-1 rounded-md pr-1.5 font-medium text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
    <Icon of={ArrowLeft01Icon} className="size-4" />
    {children}
  </Link>
);
