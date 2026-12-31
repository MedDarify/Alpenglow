"use client";

import { Analytics01Icon, Coins01Icon, Mail01Icon, SunriseIcon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/icon";

const LOOKS = [
  { key: "people", label: "People", icon: UserMultiple02Icon, hue: "#2f86ff", text: "A list on the left, the person on the right. Go through your customers with one key." },
  { key: "today", label: "Today", icon: SunriseIcon, hue: "#f0523d", text: "Who waits for an answer, who goes cold, and what is planned next." },
  { key: "deals", label: "Deals", icon: Coins01Icon, hue: "#f59e0b", text: "Pull a deal to the next stage. Every deal says what to do next, and why." },
  { key: "mail", label: "Mail", icon: Mail01Icon, hue: "#e5397f", text: "Answer, put a mail to sleep until Monday, or let a sequence ask again." },
  { key: "reports", label: "Reports", icon: Analytics01Icon, hue: "#5b6cf9", text: "Where deals come from, where they end, and what everybody has won." },
];
export const SCREENS = LOOKS.map((l) => l.key);

/** The app itself, in five real pictures. By day they are light, at night dark. */
export function Looks() {
  const [at, go] = useState(LOOKS[0].key);
  const now = LOOKS.find((l) => l.key === at)!;
  return (
    <section aria-label="A look inside">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div role="group" aria-label="What to look at" className="no-bar -mx-4 flex max-w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
          {LOOKS.map((l) => (
            <button key={l.key} aria-pressed={at === l.key} onClick={() => go(l.key)} className="relative isolate flex h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              {at === l.key && <motion.span layoutId="look" className="absolute inset-0 -z-10 border bg-sheet shadow-[0_1px_2px_rgb(20_24_36/0.06)]" style={{ borderRadius: 10 }} transition={{ type: "spring", duration: 0.4, bounce: 0.12 }} />}
              <span className="flex" style={{ color: l.hue }}>
                <Icon of={l.icon} />
              </span>
              {l.label}
            </button>
          ))}
        </div>
        <p className="max-w-[26rem] text-soft max-sm:min-h-10 lg:text-right">{now.text}</p>
      </div>
      <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-2xl border bg-sheet shadow-[0_30px_80px_-40px_rgb(20_24_36/0.4)]">
        <AnimatePresence initial={false}>
          <motion.div key={at} initial={{ opacity: 0, scale: 1.012 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.32 }} className="absolute inset-0">
            {(["day", "night"] as const).map((time) => (
              <Image key={time} src={`/screens/${at}-${time}.webp`} alt={time === "day" ? `The view ${now.label} of Alpenglow` : ""} fill unoptimized sizes="(min-width: 80rem) 76rem, 100vw" className={cn("object-cover object-left-top", time === "day" ? "dark:hidden" : "hidden dark:block")} />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
