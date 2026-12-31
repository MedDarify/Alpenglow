"use client";

import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { count, short } from "@/lib/format";
import type { Engaged } from "@/lib/types";

/** Twelve weeks of talking. What came from them grows up, what we wrote grows down. */
export function Weeks({ weeks }: { weeks: Engaged[] }) {
  const most = Math.max(2, ...weeks.map((w) => Math.max(w.got + w.talks, w.sent)));
  const bar = (n: number, look: string) => Array.from({ length: n }, (_, i) => <span key={look + i} className={cn("w-full rounded-[3px]", look)} style={{ height: `calc(${100 / most}% - 3px)` }} />);
  return (
    <>
      <ul className="mt-4 flex h-36 gap-1.5">
        {weeks.map((w, i) => (
          <li key={w.starts} className="flex min-w-0 flex-1">
            <Tooltip>
              <TooltipTrigger render={<span className="group flex flex-1 flex-col rounded-lg hover:bg-well" />}>
                <span className="flex flex-1 flex-col-reverse gap-[3px] pb-[3px]">
                  {bar(w.talks, "bg-ridge-1")}
                  {bar(w.got, "bg-ridge-2")}
                </span>
                <span className="h-px bg-ink/20" />
                <span className="flex flex-1 flex-col gap-[3px] pt-[3px]">{bar(w.sent, "bg-lead/45")}</span>
                <span className="sr-only">
                  Week of {short(w.starts)}: {w.got} mails from them, {w.talks} talks, {w.sent} mails from us
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {i === weeks.length - 1 ? "This week" : `Week of ${short(w.starts)}`}: {count(w.got, "mail")} from them, {count(w.talks, "talk")}, {w.sent} from us
              </TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-soft">
        {[["bg-ridge-1", "Calls and meetings"], ["bg-ridge-2", "Their mails"], ["bg-lead/45", "Our mails"]].map(([look, label]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2.5 rounded-[3px]", look)} />
            {label}
          </span>
        ))}
        <span className="ml-auto">since {short(weeks[0].starts)}</span>
      </div>
    </>
  );
}
