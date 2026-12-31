"use client";

import { cn } from "cn";
import { Face } from "@/components/face";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Open } from "@/lib/record";
import type { Contact } from "@/lib/types";
import { heatOf, HEATS } from "@/lib/words";

const STEP = 2.5;

/** Everybody as a dot over the line from cold to warm. Who is as warm as somebody else stands on top of them. */
export function Swarm({ contacts, dim }: { contacts: Contact[]; dim: (c: Contact) => boolean }) {
  const places = Array.from({ length: 100 / STEP }, (_, i) => contacts.filter((c) => Math.min(100 / STEP - 1, Math.floor(c.warmth.score / STEP)) === i).sort((a, b) => a.warmth.score - b.warmth.score));
  return (
    <section aria-label="Everybody by warmth" className="come">
      <div className="flex min-h-16 items-end gap-px">
        {places.map((here, i) => (
          <ul key={i} className="flex min-w-0 flex-1 flex-col-reverse items-center gap-[3px]">
            {here.map((c) => (
              <li key={c.id} className="flex">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Open
                        kind="contact"
                        id={c.id}
                        className={cn("block size-2 rounded-full outline-none transition-[transform,opacity] hover:scale-150 focus-visible:ring-3 focus-visible:ring-ring aria-[current]:scale-125 aria-[current]:ring-2 aria-[current]:ring-ink sm:size-[0.6875rem]", HEATS[heatOf(c.warmth.score)].bar, dim(c) && "opacity-15")}
                      />
                    }
                  >
                    <span className="sr-only">
                      {c.name}, {c.warmth.score} of 100
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    <Face name={c.name} className="size-6" />
                    {c.name}, {c.account} <b>{c.warmth.score}</b>
                  </TooltipContent>
                </Tooltip>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div aria-hidden className="warmth mt-2 h-1.5 rounded-full" />
      <div aria-hidden className="mt-1.5 flex justify-between text-[0.8125rem] text-soft">
        <span>Cold, we lost touch</span>
        <span>Warm, we talk</span>
      </div>
    </section>
  );
}
