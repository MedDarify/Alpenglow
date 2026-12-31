"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useState } from "react";
import { Face } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { act } from "@/lib/act";
import { count } from "@/lib/format";
import { useTeam } from "@/lib/team";
import { useContactsQuery, useEnrolMutation } from "@/store/api";

const MOST = 100;

function Choose({ id, inside, onDone }: { id: string; inside: string[]; onDone: () => void }) {
  const { mine } = useTeam();
  const { data = [] } = useContactsQuery();
  const [enrol, { isLoading }] = useEnrolMutation();
  const [on, setOn] = useState<string[]>([]);
  const free = data.filter((c) => !inside.includes(c.id) && (!mine || c.ownerId === mine)).toSorted((a, b) => a.warmth.score - b.warmth.score);
  return (
    <>
      <Command className="rounded-xl border p-0">
        <CommandInput placeholder="A name or a company" />
        <CommandList className="max-h-80">
          <CommandEmpty>Nobody is called that.</CommandEmpty>
          {free.map((c) => {
            const picked = on.includes(c.id);
            return (
              <CommandItem key={c.id} value={`${c.name} ${c.account}`} onSelect={() => setOn(picked ? on.filter((x) => x !== c.id) : on.length < MOST ? [...on, c.id] : on)} className="gap-3 py-1.5">
                <span aria-hidden className={cn("grid size-4.5 shrink-0 place-items-center rounded-[5px] border", picked ? "border-go bg-go text-on-go" : "border-ink/25")}>{picked && <Icon of={Tick02Icon} className="size-3.5" />}</span>
                <Face name={c.name} className="size-7" />
                <span className="min-w-0 flex-1 truncate">
                  {c.name} <span className="text-soft">{c.account}</span>
                </span>
                {picked && <span className="sr-only">picked</span>}
                <HeatDot score={c.warmth.score} />
              </CommandItem>
            );
          })}
        </CommandList>
      </Command>
      <Button disabled={!on.length || isLoading} className="justify-self-start" onClick={async () => (await act(enrol({ id, contactIds: on }), `${count(on.length, "person is", "people are")} in it now.`)) && onDone()}>
        {on.length ? `Add ${count(on.length, "person", "people")}` : "Add"}
      </Button>
    </>
  );
}

export const Enrol = ({ id, name, inside, open, onClose }: { id: string; name: string; inside: string[]; open: boolean; onClose: () => void }) => (
  <Modal title="Add people" note={`The coldest first. Everybody you pick starts "${name}" today.`} open={open} onClose={onClose}>
    <Choose id={id} inside={inside} onDone={onClose} />
  </Modal>
);
