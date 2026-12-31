"use client";

import { Add01Icon, Analytics01Icon, Building03Icon, Calendar03Icon, CheckmarkCircle02Icon, Coins01Icon, Mail01Icon, RouteIcon, SunriseIcon, ThermometerColdIcon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Face, Mark } from "@/components/face";
import { Icon } from "@/components/icon";
import { StageTag } from "@/components/stage";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useStill } from "@/lib/hooks";
import type { Hit } from "@/lib/types";
import { useSearchQuery } from "@/store/api";

const PLACES = [
  { title: "Today", link: "/", icon: SunriseIcon },
  { title: "People", link: "/contacts", icon: UserMultiple02Icon },
  { title: "People who go cold", link: "/contacts?heat=cold", icon: ThermometerColdIcon },
  { title: "Companies", link: "/companies", icon: Building03Icon },
  { title: "Deals", link: "/pipeline", icon: Coins01Icon },
  { title: "Forecast", link: "/pipeline?look=forecast", icon: Analytics01Icon },
  { title: "Mail", link: "/inbox", icon: Mail01Icon },
  { title: "Sequences", link: "/inbox?look=sequences", icon: RouteIcon },
  { title: "Calendar", link: "/calendar", icon: Calendar03Icon },
  { title: "Tasks", link: "/tasks", icon: CheckmarkCircle02Icon },
  { title: "Reports", link: "/reports", icon: Analytics01Icon },
  { title: "Add a deal", link: "/pipeline?new=deal", icon: Add01Icon },
  { title: "Add a person", link: "/contacts?new=contact", icon: Add01Icon },
  { title: "Write a mail", link: "/inbox?new=mail", icon: Add01Icon },
  { title: "Plan an event", link: "/calendar?new=event", icon: Add01Icon },
  { title: "Add a task", link: "/tasks?new=task", icon: Add01Icon },
];
const KINDS = [
  { key: "contacts", label: "People" },
  { key: "companies", label: "Companies" },
  { key: "deals", label: "Deals" },
  { key: "mails", label: "Mail" },
] as const;

/** ⌘K: finds people, companies, deals and mail on the server, and the places of the app right here. */
export function SearchBox({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [only, setOnly] = useState<(typeof KINDS)[number]["key"] | null>(null);
  const q = useStill(text.trim(), 160);
  const { currentData: hits, data: last } = useSearchQuery(q, { skip: !open || !q });
  const found = q ? (hits ?? last) : undefined;
  const places = only ? [] : PLACES.filter((p) => p.title.toLowerCase().includes(text.trim().toLowerCase()));
  const go = (link: string) => {
    onOpenChange(false);
    setText("");
    setOnly(null);
    router.push(link);
  };
  const picture = (key: string, h: Hit) =>
    h.trade ? <Mark name={h.title} /> : key === "contacts" ? <Face name={h.title} className="size-9" /> : <span className="grid size-9 shrink-0 place-items-center rounded-[30%] bg-well text-soft"><Icon of={key === "mails" ? Mail01Icon : Coins01Icon} /></span>;
  return (
    <CommandDialog className="top-[12vh] rounded-2xl! sm:max-w-2xl" open={open} onOpenChange={onOpenChange} title="Find" description="Find a person, a company, a deal or a mail">
      <Command shouldFilter={false}>
        <CommandInput placeholder="A name, a company, a town, or words from a mail" value={text} onValueChange={setText} />
        {!!text.trim() && (
          <div role="group" aria-label="Show only" className="flex gap-1.5 px-3 pt-2">
            {KINDS.map(({ key, label }) => (
              <button key={key} aria-pressed={only === key} onClick={() => setOnly(only === key ? null : key)} className="flex h-8 items-center gap-1.5 rounded-md bg-well px-2.5 text-[0.8125rem] font-medium text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-tint aria-pressed:text-tint-ink">
                {label}
                {!!found?.[key].length && <span className="opacity-70">{found[key].length}</span>}
              </button>
            ))}
          </div>
        )}
        <CommandList className="max-h-[26rem]">
          <CommandEmpty>{q && !found ? "Looking..." : `Nothing is called "${text}".`}</CommandEmpty>
          {KINDS.filter(({ key }) => (!only || only === key) && found?.[key].length).map(({ key, label }) => (
            <CommandGroup key={key} heading={label}>
              {found![key].map((h) => (
                <CommandItem key={h.link} value={h.link} onSelect={() => go(h.link)} className="gap-3 py-2">
                  {picture(key, h)}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{h.title}</span>
                    <span className="block truncate text-[0.8125rem] text-soft">{h.text}</span>
                  </span>
                  {h.stage && <StageTag stage={h.stage} />}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          {!!places.length && (
            <CommandGroup heading="Go to">
              {places.map(({ title, link, icon }) => (
                <CommandItem key={title} value={title} onSelect={() => go(link)} className="gap-3 py-2">
                  <Icon of={icon} className="text-soft" />
                  {title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
