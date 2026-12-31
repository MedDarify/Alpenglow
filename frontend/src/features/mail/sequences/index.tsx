"use client";

import { cn } from "cn";
import { Face } from "@/components/face";
import { Cell, Line, Table } from "@/components/table";
import { Chip, Empty, Trouble, Wait } from "@/components/state";
import { first, percent, share } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";
import type { Flow } from "@/lib/types";
import { useSequencesQuery } from "@/store/api";
import { SequenceView } from "./one";

export const Running = ({ state }: { state: Flow }) => <Chip className={state === "active" ? "bg-good-soft text-good-ink" : "text-soft"}>{state === "active" ? "Running" : "Stopped"}</Chip>;

export function Sequences() {
  const { get, set } = useAddress();
  const { person } = useTeam();
  const { data, error, refetch } = useSequencesQuery();
  const id = get("sequence");
  if (id) return <SequenceView id={id} />;
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} />;
  if (!data.length)
    return (
      <Empty title="There is no sequence yet" className="bleed border-t">
        A sequence writes, calls and reminds on the days you choose, and stops when the customer answers.
      </Empty>
    );
  return (
    <Table
      label="Sequences"
      head={
        <>
          <th className="h-9 font-medium">Name</th>
          <th className="font-medium @max-2xl:hidden">State</th>
          <th className="pr-5 text-right font-medium @max-xl:hidden">On the way</th>
          <th className="pr-5 text-right font-medium">Answered</th>
          <th className="pr-5 text-right font-medium @max-xl:hidden">Met</th>
          <th className="font-medium @max-md:hidden">With</th>
        </>
      }
    >
      {data.map((s) => {
        const owner = person(s.ownerId);
        const rate = share(s.answered, s.people);
        return (
          <Line key={s.id} onClick={() => set({ sequence: s.id }, "push")}>
            <Cell>
              <button className="block rounded-md text-left font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{s.name}</button>
              <span className="block text-[0.8125rem] text-soft">
                {s.steps} steps in {s.days} working days
              </span>
            </Cell>
            <Cell className="@max-2xl:hidden">
              <Running state={s.state} />
            </Cell>
            <Cell className="text-right @max-xl:hidden">
              {s.running} <span className="text-soft">of {s.people}</span>
            </Cell>
            <Cell>
              <span className="flex items-center justify-end gap-3">
                <span aria-hidden className="h-1.5 w-20 overflow-hidden rounded-full bg-groove @max-2xl:hidden">
                  <span className="block h-full rounded-full bg-main" style={{ width: percent(rate) }} />
                </span>
                <b className={cn("w-9 text-right", !s.people && "font-normal text-soft")}>{s.people ? percent(rate) : "none"}</b>
              </span>
            </Cell>
            <Cell className="text-right @max-xl:hidden">{s.booked}</Cell>
            <Cell className="@max-md:hidden">
              {owner && (
                <span className="flex items-center gap-2">
                  <Face name={owner.name} className="size-6" />
                  <span className="@max-2xl:hidden">{first(owner.name)}</span>
                </span>
              )}
            </Cell>
          </Line>
        );
      })}
    </Table>
  );
}
