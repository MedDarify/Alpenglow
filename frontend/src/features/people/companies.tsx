"use client";

import { useState } from "react";
import { Face, Mark } from "@/components/face";
import { Find } from "@/components/find";
import { Heat } from "@/components/heat";
import { Pick } from "@/components/pick";
import { SortHead, useSorted } from "@/components/sorted";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Cell, Line, Table } from "@/components/table";
import { count, eurShort, first } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { Open, useLine, useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Account, Trade } from "@/lib/types";
import { keys, TRADES } from "@/lib/words";
import { useAccountsQuery } from "@/store/api";
import { link } from "./index";

const COLUMNS = { name: (a: Account) => a.name, city: (a: Account) => a.city, size: (a: Account) => a.size, score: (a: Account) => a.score, open: (a: Account) => a.openCents, won: (a: Account) => a.wonCents };

function Rows({ accounts }: { accounts: Account[] }) {
  const { person } = useTeam();
  const lineOf = useLine();
  const { sorted, sort, press } = useSorted(accounts, COLUMNS, { by: "won", down: true });
  useOrder("Company", sorted.map((a) => `company.${a.id}`));
  const head = { sort, press };
  return (
    <Table
      label="The companies"
      head={
        <>
          <SortHead by="name" {...head}>
            Company
          </SortHead>
          <SortHead by="city" className="@max-2xl:hidden" {...head}>
            Where
          </SortHead>
          <SortHead by="size" right className="pr-8 @max-5xl:hidden" {...head}>
            People there
          </SortHead>
          <SortHead by="score" {...head}>
            Warmth
          </SortHead>
          <SortHead by="open" right className="@max-lg:hidden" {...head}>
            Open deals
          </SortHead>
          <SortHead by="won" right className="@max-xl:hidden" {...head}>
            Bought so far
          </SortHead>
          <th scope="col" className="pl-6 font-medium @max-2xl:hidden">
            With
          </th>
        </>
      }
    >
      {sorted.map((a) => {
        const owner = person(a.ownerId);
        return (
          <Line key={a.id} {...lineOf("company", a.id)}>
            <Cell className="@max-2xl:w-full @max-2xl:max-w-0">
              <span className="flex items-center gap-3">
                <Mark name={a.name} />
                <span className="min-w-0 leading-tight">
                  <Open kind="company" id={a.id} className={link}>
                    {a.name}
                  </Open>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">
                    {TRADES[a.trade].label}, {count(a.contacts, "contact")}
                  </span>
                </span>
              </span>
            </Cell>
            <Cell className="@max-2xl:hidden">
              {a.city} <span className="text-soft @max-4xl:hidden">{a.country}</span>
            </Cell>
            <Cell className="pr-8 text-right text-soft @max-5xl:hidden">{a.size.toLocaleString("en-US")}</Cell>
            <Cell>
              <Heat score={a.score} />
            </Cell>
            <Cell className="pr-0 text-right font-medium whitespace-nowrap @max-lg:hidden">{a.openCents ? eurShort(a.openCents) : <span className="font-normal text-soft">none</span>}</Cell>
            <Cell className="pr-0 pl-4 text-right font-medium whitespace-nowrap @max-xl:hidden">{a.wonCents ? eurShort(a.wonCents) : <span className="font-normal text-soft">nothing yet</span>}</Cell>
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
  );
}

export function Companies() {
  const { get, set } = useAddress();
  const { data, error, refetch } = useAccountsQuery();
  const [text, setText] = useState("");
  const trade = get("trade") as Trade | undefined;
  const words = text.trim().toLowerCase();
  const found = (data ?? []).filter((a) => (!trade || a.trade === trade) && (!words || [a.name, a.city, a.country].some((t) => t.toLowerCase().includes(words))));
  return (
    <div className="grid gap-5">
      <Head title="Companies">{data ? `${count(data.filter((a) => a.wonCents > 0).length, "customer")}, and ${data.filter((a) => !a.wonCents).length} who did not buy yet.` : "\u00a0"}</Head>
      {data ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Find label="Find a company or a town" value={text} onChange={setText} className="w-64 flex-1 @xl:max-w-72" />
            <Pick label="Kind of company" look="bar" none="All kinds" value={trade ?? ""} onChange={(v) => set({ trade: v })} options={keys(TRADES).map((k) => ({ value: k, label: TRADES[k].many }))} />
          </div>
          {found.length ? (
            <Rows accounts={found} />
          ) : (
            <Empty title="No company is here" className="bleed border-t">
              {words ? `Nothing fits "${text.trim()}".` : "Choose another kind."}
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
