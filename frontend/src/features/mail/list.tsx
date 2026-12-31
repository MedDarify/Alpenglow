"use client";

import { StarIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { waited } from "@/lib/folders";
import { near, when } from "@/lib/format";
import { useTeam } from "@/lib/team";
import type { Thread } from "@/lib/types";

/** The mails of a folder, one under the other. */
export function MailList({ threads, open, onOpen, all }: { threads: Thread[]; open?: string; onOpen: (id: string) => void; all?: boolean }) {
  const { today, person } = useTeam();
  return (
    <ul className="grid grid-cols-1">
      {threads.map((t) => {
        const days = waited(t, today);
        const owner = all ? person(t.ownerId) : undefined;
        return (
          <li key={t.id} className="border-b">
            <button
              onClick={() => onOpen(t.id)}
              aria-current={open === t.id || undefined}
              className="relative flex w-full gap-3 px-(--pad) py-3 text-left outline-none transition-colors hover:bg-well/70 focus-visible:bg-well @3xl/mail:aria-[current]:bg-picked"
            >
              {t.unread && <span aria-hidden className="absolute top-[1.625rem] left-[calc(var(--pad)/2-0.25rem)] size-2 rounded-full bg-[#e5397f]" />}
              <Face name={t.who.name} className="size-9" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className={cn("min-w-0 truncate", t.unread ? "font-semibold" : "font-medium")}>{t.who.name}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-soft">{t.who.account}</span>
                  {t.starred && <Icon of={StarIcon} className="size-3.5 self-center text-amber [&_path]:fill-current" />}
                  <span className="shrink-0 text-[0.8125rem] text-soft">{when(t.touchedAt, today)}</span>
                </span>
                <span className={cn("mt-0.5 block truncate", t.unread && "font-semibold")}>
                  {t.unread && <span className="sr-only">Not read: </span>}
                  {t.subject}
                </span>
                <span className="mt-0.5 block truncate text-[0.8125rem] text-soft">
                  {!t.theirs && "We: "}
                  {t.last}
                </span>
                {(days > 1 || (t.sleepsOn && t.sleepsOn > today) || owner) && (
                  <span className="mt-1.5 flex items-center gap-2 text-xs font-medium text-soft">
                    {days > 1 && <span className="text-amber-ink">waits for {days} days</span>}
                    {t.sleepsOn && t.sleepsOn > today && <span>back {near(t.sleepsOn, today)}</span>}
                    {owner && (
                      <span className="ml-auto flex items-center gap-1.5 font-normal">
                        <Face name={owner.name} className="size-4" />
                        {owner.name}
                      </span>
                    )}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
