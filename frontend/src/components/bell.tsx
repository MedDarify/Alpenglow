"use client";

import { Notification02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { when } from "@/lib/format";
import { useTeam } from "@/lib/team";
import { useNoticesQuery, useSeenMutation } from "@/store/api";

export function Bell() {
  const { today } = useTeam();
  const router = useRouter();
  const { data = [] } = useNoticesQuery();
  const [seen] = useSeenMutation();
  const [open, setOpen] = useState(false);
  const fresh = data.filter((n) => !n.read).length;
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o && fresh) seen(); // what was new stays marked while you look
      }}
    >
      <PopoverTrigger render={<Button variant="ghost" size="icon-sm" aria-label={fresh ? `News, ${fresh} new` : "News"} className="relative" />}>
        <motion.span key={fresh} animate={fresh ? { rotate: [0, 16, -12, 8, -4, 0] } : undefined} transition={{ duration: 0.7 }} style={{ originY: 0 }}>
          <Icon of={Notification02Icon} />
        </motion.span>
        {fresh > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#e5397f] px-1 text-[0.6875rem] leading-none font-semibold text-white ring-2 ring-page max-lg:ring-sheet">{fresh}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-[min(23rem,calc(100vw-1.5rem))] gap-0 p-0">
        <h2 className="px-5 pt-4 pb-2 text-[0.9375rem]">News</h2>
        <ul className="max-h-[26rem] overflow-y-auto p-2 pt-0">
          {data.map((n) => (
            <li key={n.id}>
              <button
                className="flex w-full gap-3 rounded-lg px-3 py-2.5 text-left outline-none hover:bg-well focus-visible:bg-well"
                onClick={() => {
                  setOpen(false);
                  if (fresh) seen();
                  router.push(n.link);
                }}
              >
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-main")} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block", !n.read && "font-semibold")}>{n.title}</span>
                  <span className="block text-[0.8125rem] text-soft">{n.text}</span>
                </span>
                <span className="shrink-0 pt-px text-xs text-soft">{when(n.at, today)}</span>
              </button>
            </li>
          ))}
          {!data.length && <li className="px-3 py-8 text-center text-soft">Nothing yet. Answers, signatures and customers who go cold appear here.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
