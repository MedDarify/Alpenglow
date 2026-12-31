"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useState } from "react";
import { Face, Mark } from "@/components/face";
import { Find } from "@/components/find";
import { Heat } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Pick } from "@/components/pick";
import { Segment } from "@/components/segment";
import { SortHead, useSorted } from "@/components/sorted";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Cell, Line, Table } from "@/components/table";
import { Button } from "@/components/ui/button";
import { useWho, Whose } from "@/components/whose";
import { eurShort, first } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { Open, useLine, useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Contact, Heat as HeatName, Trade } from "@/lib/types";
import { HEATS, keys, TRADES } from "@/lib/words";
import { useContactsQuery } from "@/store/api";
import { Swarm } from "./swarm";

const COLUMNS = {
  name: (c: Contact) => c.name,
  account: (c: Contact) => c.account,
  score: (c: Contact) => c.warmth.score,
  moved: (c: Contact) => c.warmth.score - c.warmth.before,
  quiet: (c: Contact) => c.warmth.quiet ?? 9999,
  open: (c: Contact) => c.openCents,
};
/** The name in a line. It is the link, so the line works from the keyboard too. */
export const link = "block max-w-full truncate rounded-sm font-medium outline-none group-hover:underline group-hover:decoration-ink/30 group-hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50";

function Rows({ contacts }: { contacts: Contact[] }) {
  const { person } = useTeam();
  const lineOf = useLine();
  const { sorted, sort, press } = useSorted(contacts, COLUMNS, { by: "score", down: true });
  const [many, more] = useState(40);
  const shown = sorted.slice(0, many);
  useOrder("Person", shown.map((c) => `contact.${c.id}`));
  const head = { sort, press };
  return (
    <>
      <Table
        label="The people"
        head={
          <>
            <SortHead by="name" {...head}>
              Name
            </SortHead>
            <SortHead by="account" className="@max-xl:hidden" {...head}>
              Company
            </SortHead>
            <SortHead by="score" {...head}>
              Warmth
            </SortHead>
            <SortHead by="moved" className="@max-4xl:hidden" {...head}>
              In 30 days
            </SortHead>
            <SortHead by="quiet" className="@max-5xl:hidden" {...head}>
              Last heard from
            </SortHead>
            <SortHead by="open" right className="@max-lg:hidden" {...head}>
              Open deals
            </SortHead>
            <th scope="col" className="pl-6 font-medium @max-2xl:hidden">
              With
            </th>
          </>
        }
      >
        {shown.map((c) => {
          const owner = person(c.ownerId);
          const moved = c.warmth.score - c.warmth.before;
          return (
            <Line key={c.id} {...lineOf("contact", c.id)}>
              <Cell className="@max-xl:w-full @max-xl:max-w-0">
                <span className="flex items-center gap-3">
                  <Face name={c.name} className="size-9" />
                  <span className="min-w-0 leading-tight">
                    <Open kind="contact" id={c.id} className={link}>
                      {c.name}
                    </Open>
                    <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">
                      {c.job}
                      <span className="@xl:hidden">, {c.account}</span>
                    </span>
                  </span>
                </span>
              </Cell>
              <Cell className="@max-xl:hidden">
                <span className="flex items-center gap-2.5">
                  <Mark name={c.account} className="size-7" />
                  <span className="truncate">{c.account}</span>
                </span>
              </Cell>
              <Cell>
                <Heat score={c.warmth.score} />
              </Cell>
              <Cell className={cn("whitespace-nowrap @max-4xl:hidden", moved <= -10 ? "text-cold-ink" : moved >= 10 ? "text-glow-ink" : "text-soft")}>{moved === 0 ? "the same" : `${Math.abs(moved)} ${moved > 0 ? "warmer" : "colder"}`}</Cell>
              <Cell className="whitespace-nowrap text-soft @max-5xl:hidden">{c.warmth.quiet === null ? "never" : c.warmth.quiet === 0 ? "today" : c.warmth.quiet === 1 ? "yesterday" : `${c.warmth.quiet} days ago`}</Cell>
              <Cell className="pr-0 text-right font-medium whitespace-nowrap @max-lg:hidden">{c.openCents ? eurShort(c.openCents) : <span className="font-normal text-soft">none</span>}</Cell>
              <Cell className="pl-6 @max-2xl:hidden">
                {owner && (
                  <span className="flex items-center gap-2" title={owner.name}>
                    <Face name={owner.name} className="size-6" />
                    <span className="@max-4xl:sr-only">{first(owner.name)}</span>
                  </span>
                )}
              </Cell>
            </Line>
          );
        })}
      </Table>
      {contacts.length > many && (
        <div className="bleed border-t py-4 text-center">
          <Button variant="secondary" onClick={() => more(contacts.length)}>
            Show all {contacts.length}
          </Button>
        </div>
      )}
    </>
  );
}

export function People() {
  const { get, set } = useAddress();
  const { data, error, refetch } = useContactsQuery();
  const [text, setText] = useState("");
  const heat = get("heat") as HeatName | undefined;
  const trade = get("trade") as Trade | undefined;
  const who = useWho();
  const theirs = (data ?? []).filter((c) => !who || c.ownerId === who);
  const words = text.trim().toLowerCase();
  const fits = (c: Contact) => (!heat || c.warmth.heat === heat) && (!trade || c.trade === trade) && (!words || [c.name, c.account, c.city, c.job, ...c.tags].some((t) => t.toLowerCase().includes(words)));
  const found = theirs.filter(fits);
  const many = (h: HeatName) => theirs.filter((c) => c.warmth.heat === h).length;

  return (
    <div className="grid gap-5">
      <Head
        title="People"
        right={
          <>
            <Whose />
            <Button onClick={() => set({ new: "contact" }, "push")}>
              <Icon of={Add01Icon} />
              Add a person
            </Button>
          </>
        }
      >
        {data ? `${many("warm")} are warm, ${many("mild")} are in between, and ${many("cold")} are cold.` : "\u00a0"}
      </Head>
      {data ? (
        <>
          <Swarm contacts={theirs} dim={(c) => !fits(c)} />
          <div className="flex flex-wrap items-center gap-2">
            <Find label="Find a name, a company or a town" value={text} onChange={setText} className="w-64 flex-1 @xl:max-w-72 @max-lg:min-w-full" />
            <Segment label="How warm" items={[{ value: "", label: "All" }, ...keys(HEATS).map((h) => ({ value: h, label: HEATS[h].label }))]} value={heat ?? ""} onChange={(v) => set({ heat: v })} />
            <Pick label="Kind of company" look="bar" none="All companies" value={trade ?? ""} onChange={(v) => set({ trade: v })} options={keys(TRADES).map((k) => ({ value: k, label: TRADES[k].many }))} />
          </div>
          {found.length ? (
            <Rows contacts={found} />
          ) : (
            <Empty title="Nobody is here" className="bleed border-t">
              {words ? `Nobody fits "${text.trim()}".` : "Choose less, and they come back."}
            </Empty>
          )}
        </>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <Wait rows={8} />
      )}
    </div>
  );
}
