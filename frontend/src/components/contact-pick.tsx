"use client";

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useState } from "react";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useContactsQuery } from "@/store/api";

/** Finds somebody at a customer by their name or the name of their company. */
export function ContactPick({ id, value, onChange, none, ...rest }: { id?: string; value: string | null; onChange: (id: string | null) => void; none?: string; "aria-invalid"?: true; "aria-describedby"?: string }) {
  const { data = [] } = useContactsQuery();
  const [open, setOpen] = useState(false);
  const one = data.find((c) => c.id === value);
  const pick = (v: string | null) => {
    onChange(v);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        {...rest}
        render={<button type="button" className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-ink/12 bg-sheet px-3 text-left outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive" />}
      >
        {one ? (
          <>
            <Face name={one.name} className="size-6" />
            <span className="min-w-0 flex-1 truncate">
              {one.name} <span className="text-soft">{one.account}</span>
            </span>
          </>
        ) : (
          <span className="flex-1 text-soft">{none ?? "Pick a person"}</span>
        )}
        <Icon of={ArrowDown01Icon} className="size-4 text-soft" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-72 p-1">
        <Command>
          <CommandInput placeholder="A name or a company" />
          <CommandList className="max-h-64">
            <CommandEmpty>Nobody is called that.</CommandEmpty>
            {none && (
              <CommandItem value={none} onSelect={() => pick(null)}>
                {none}
              </CommandItem>
            )}
            {data.map((c) => (
              <CommandItem key={c.id} value={`${c.name} ${c.account}`} onSelect={() => pick(c.id)} className={cn("gap-2.5 py-1.5", c.id === value && "font-medium")}>
                <Face name={c.name} className="size-6" />
                <span className="min-w-0 flex-1 truncate">
                  {c.name} <span className="font-normal text-soft">{c.account}</span>
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
