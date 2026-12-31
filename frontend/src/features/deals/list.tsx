"use client";

import { cn } from "cn";
import { Face, Mark } from "@/components/face";
import { Heat } from "@/components/heat";
import { SortHead, useSorted } from "@/components/sorted";
import { StageTag } from "@/components/stage";
import { Cell, Line, Table } from "@/components/table";
import { link } from "@/features/people";
import { dayNumber, eur0, eurShort, first, near } from "@/lib/format";
import { Open, useLine, useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Deal, Stage } from "@/lib/types";
import { isOpen } from "@/lib/words";
import { QUIET } from "./card";

const ORDER: Stage[] = ["lead", "qualified", "proposal", "terms", "won", "lost"];
const COLUMNS = {
  account: (d: Deal) => d.account,
  stage: (d: Deal) => ORDER.indexOf(d.stage),
  warmth: (d: Deal) => d.warmth,
  quiet: (d: Deal) => d.quiet,
  cents: (d: Deal) => d.cents,
  weighted: (d: Deal) => d.weighted,
  closes: (d: Deal) => dayNumber(d.closedOn ?? d.closesOn),
};

/** The same deals as lines, to sort and compare. */
export function List({ deals, over }: { deals: Deal[]; over?: "won" | "lost" }) {
  const { person, today } = useTeam();
  const lineOf = useLine();
  const { sorted, sort, press } = useSorted(deals, COLUMNS, over ? { by: "closes", down: true } : { by: "weighted", down: true });
  useOrder("Deal", sorted.map((d) => `deal.${d.id}`));
  const head = { sort, press };
  return (
    <Table
      label="The deals"
      head={
        <>
          <SortHead by="account" {...head}>
            Deal
          </SortHead>
          <SortHead by="stage" className="@max-xl:hidden" {...head}>
            Stage
          </SortHead>
          {over === "lost" ? (
            <th scope="col" className="font-medium @max-3xl:hidden">
              Why
            </th>
          ) : (
            <>
              <SortHead by="warmth" className="@max-3xl:hidden" {...head}>
                Warmth
              </SortHead>
              <SortHead by="quiet" className="@max-5xl:hidden" {...head}>
                Last talk
              </SortHead>
            </>
          )}
          <SortHead by="cents" right className="pr-6" {...head}>
            Worth
          </SortHead>
          {!over && (
            <SortHead by="weighted" right className="pr-6 @max-5xl:hidden" {...head}>
              Forecast counts
            </SortHead>
          )}
          <SortHead by="closes" className="@max-xl:hidden" {...head}>
            {over ? "Closed" : "Closes"}
          </SortHead>
          <th scope="col" className="font-medium @max-2xl:hidden">
            With
          </th>
        </>
      }
    >
      {sorted.map((d) => {
        const owner = person(d.ownerId);
        const day = near(d.closedOn ?? d.closesOn, today);
        return (
          <Line key={d.id} {...lineOf("deal", d.id)}>
            <Cell className="@max-xl:w-full @max-xl:max-w-0">
              <span className="flex items-center gap-3">
                <Mark name={d.account} />
                <span className="min-w-0 leading-tight">
                  <Open kind="deal" id={d.id} className={link}>
                    {d.account}
                  </Open>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">{d.name}</span>
                  <span className="mt-1 flex items-center gap-2 text-[0.8125rem] text-soft @xl:hidden">
                    <StageTag stage={d.stage} className="gap-1.5 text-ink" />
                    <span className={cn(d.late && "text-amber-ink")}>{day}</span>
                  </span>
                </span>
              </span>
            </Cell>
            <Cell className="@max-xl:hidden">
              <StageTag stage={d.stage} className="font-normal" />
            </Cell>
            {over === "lost" ? (
              <Cell className="w-[34%] max-w-0 truncate text-soft @max-3xl:hidden">{d.lostWhy}</Cell>
            ) : (
              <>
                <Cell className="@max-3xl:hidden">
                  <Heat score={d.warmth} />
                </Cell>
                <Cell className={cn("whitespace-nowrap @max-5xl:hidden", isOpen(d.stage) && d.quiet >= QUIET ? "text-cold-ink" : "text-soft")}>{d.quiet === 0 ? "today" : d.quiet === 1 ? "yesterday" : `${d.quiet} days ago`}</Cell>
              </>
            )}
            <Cell className="pr-6 text-right font-medium whitespace-nowrap" title={eur0(d.cents)}>
              {eurShort(d.cents)}
            </Cell>
            {!over && <Cell className="pr-6 text-right whitespace-nowrap text-soft @max-5xl:hidden">{eurShort(d.weighted)}</Cell>}
            <Cell className={cn("whitespace-nowrap @max-xl:hidden", d.late ? "text-amber-ink" : "text-soft")}>{day}</Cell>
            <Cell className="@max-2xl:hidden">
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
