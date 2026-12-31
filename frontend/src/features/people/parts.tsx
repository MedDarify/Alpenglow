"use client";

import { Calendar03Icon, Call02Icon, CheckmarkCircle02Icon, Coins01Icon, File02Icon, Mail01Icon, MoreHorizontalIcon, PencilEdit02Icon, StarIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Face, Mark } from "@/components/face";
import { Icon } from "@/components/icon";
import { Facts } from "@/components/lists";
import { StageSteps } from "@/components/stage";
import { Chip } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { act } from "@/lib/act";
import { brief, type Note } from "@/lib/brief";
import { eur0, first, near, short } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Contact, ContactPage, Deal } from "@/lib/types";
import { useFollowMutation, useTasksQuery } from "@/store/api";

/** The face, the name and where this person works, with a star to follow them. */
export function PersonTop({ c, page }: { c: Contact; page?: boolean }) {
  const [follow] = useFollowMutation();
  const Name = page ? "h1" : "h2";
  return (
    <header className="flex items-start gap-3.5">
      <Face name={c.name} className="size-15" />
      <div className="min-w-0 flex-1 pt-1">
        <Name className="text-[1.3125rem] leading-tight tracking-[-0.025em]">{c.name}</Name>
        <p className="mt-1 text-soft">
          {c.job},{" "}
          <Open kind="company" id={c.accountId} className="rounded-sm whitespace-nowrap text-ink underline decoration-ink/25 underline-offset-3 outline-none hover:decoration-ink focus-visible:ring-3 focus-visible:ring-ring/50">
            <Mark name={c.account} className="mr-1.5 size-[1.125rem] align-[-0.2rem]" />
            {c.account}
          </Open>
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-pressed={c.following}
        aria-label={c.following ? `Do not follow ${c.name} any more` : `Follow ${c.name}`}
        title={c.following ? "You follow them" : "Follow, and hear when they get warmer or colder"}
        onClick={() => void act(follow({ id: c.id, on: !c.following }), c.following ? undefined : `You hear when ${first(c.name)} gets warmer or colder.`)}
      >
        <motion.span key={String(c.following)} initial={{ scale: 0.5, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", duration: 0.5, bounce: 0.5 }} className={cn(c.following ? "text-amber [&_path]:fill-current" : "text-soft")}>
          <Icon of={StarIcon} />
        </motion.span>
      </Button>
    </header>
  );
}

/** What can be done with somebody: write, call, plan, and more. */
export function PersonActs({ page: { contact: c, mayChange }, onEdit }: { page: ContactPage; onEdit: () => void }) {
  const { set } = useAddress();
  const add = (what: string) => set({ new: what, contact: c.id }, "push");
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => add("mail")}>
        <Icon of={Mail01Icon} />
        Write
      </Button>
      {c.phone && (
        <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} title={c.phone} className={buttonVariants({ variant: "outline" })}>
          <Icon of={Call02Icon} />
          Call
        </a>
      )}
      <Button variant="outline" onClick={() => add("event")}>
        <Icon of={Calendar03Icon} />
        Plan
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More" />}>
          <Icon of={MoreHorizontalIcon} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => add("task")}>
            <Icon of={CheckmarkCircle02Icon} className="text-soft" />
            Add a task
          </DropdownMenuItem>
          {mayChange && (
            <>
              <DropdownMenuItem onClick={() => add("deal")}>
                <Icon of={Coins01Icon} className="text-soft" />
                Add a deal
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onEdit}>
                <Icon of={PencilEdit02Icon} className="text-soft" />
                Change
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** An open deal with the way it has gone so far. */
export function DealBox({ deal: d, name = true }: { deal: Deal; name?: boolean }) {
  const { today } = useTeam();
  return (
    <Open kind="deal" id={d.id} className="block rounded-2xl border p-3.5 transition-colors outline-none hover:border-ink/20 focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="flex items-center gap-3">
        {name && <Mark name={d.account} className="size-[2.125rem]" />}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-semibold">{d.name}</span>
          <span className={cn("mt-0.5 block truncate text-[0.8125rem]", d.late ? "text-amber-ink" : "text-soft")}>{d.late ? `should have closed ${near(d.closesOn, today)}` : `should close ${near(d.closesOn, today)}`}</span>
        </span>
        <b className="text-base tracking-[-0.02em]">{eur0(d.cents)}</b>
      </span>
      <StageSteps stage={d.stage} className="mt-3" />
    </Open>
  );
}

const ABOUT: Record<Note["about"], [IconSvgElement, string]> = { mail: [Mail01Icon, "#e5397f"], quote: [File02Icon, "#8b5cf6"], task: [CheckmarkCircle02Icon, "#0b8fa8"], meeting: [Calendar03Icon, "#12a36f"] };

/** What to know before the talk. */
export function Before({ page }: { page: ContactPage }) {
  const { today } = useTeam();
  const { data: tasks = [] } = useTasksQuery({});
  const notes = brief(page, tasks, today);
  if (!notes.length) return null;
  return (
    <section aria-label="Before you talk">
      <h2 className="text-[0.9375rem]">Before you talk</h2>
      <ul className="mt-1.5 grid grid-cols-1">
        {notes.map((n) => {
          const [icon, hue] = ABOUT[n.about];
          return (
            <li key={n.about + n.text}>
              <Link href={n.link} className="-mx-2 flex gap-3 rounded-lg px-2 py-1.5 outline-none hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="mt-px flex h-[1.125rem]" style={{ color: hue }}>
                  <Icon of={icon} />
                </span>
                <span className="min-w-0 break-words">{n.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The time where the customer is, so nobody calls at night. */
function TheirTime({ zone }: { zone: string }) {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => set(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(now);
  const hour = Number(time.slice(0, 2));
  return (
    <>
      {time}
      <span className="font-normal text-soft">{hour >= 8 && hour < 18 ? ", a good time to call" : ", too late or too early"}</span>
    </>
  );
}

export function PersonFacts({ page: { contact: c, wonCents } }: { page: ContactPage }) {
  const { person } = useTeam();
  const owner = person(c.ownerId);
  return (
    <section aria-label="Good to know">
      <h2 className="text-[0.9375rem]">Good to know</h2>
      {!!c.tags.length && (
        <p className="mt-2 flex flex-wrap gap-1.5">
          {c.tags.map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
        </p>
      )}
      <Facts
        rows={[
          ["Email", c.email],
          ["Phone", c.phone || "not known"],
          ["Town", `${c.city}, ${c.country}`],
          ["Time there", <TheirTime key="t" zone={c.zone} />],
          ["Bought so far", wonCents ? eur0(wonCents) : "nothing yet"],
          ["Looked after by", <span key="o" className="inline-flex items-center gap-2">{owner && <Face name={owner.name} className="size-5" />}{owner?.name}</span>],
          ["Known since", `${short(c.madeOn)} ${c.madeOn.slice(0, 4)}`],
        ]}
      />
    </section>
  );
}
