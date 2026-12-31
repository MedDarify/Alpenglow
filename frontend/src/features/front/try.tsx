"use client";

import { Call02Icon, Mail01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { Slider } from "@/components/ui/slider";
import { count } from "@/lib/format";
import type { Heat } from "@/lib/types";
import { heatOf, HEATS } from "@/lib/words";
import { cool, MOST } from "./cool";
import { Peaks } from "./peaks";

const NEXT: Record<Heat, { icon: typeof Call02Icon; look: string; title: string; text: string }> = {
  warm: { icon: Tick02Icon, look: "bg-good-soft text-good-ink", title: "Nothing to do", text: "Ines answers within a day." },
  mild: { icon: Mail01Icon, look: "bg-amber-soft text-amber-ink", title: "Write to Ines", text: "Two sentences are enough to stay in touch." },
  cold: { icon: Call02Icon, look: "bg-glow-soft text-glow-ink", title: "Call Ines today", text: "A deal of €32,800 waits on this table." },
};
/** Where the slider goes by itself when the page opens. */
const SHOW = 48;

/** The idea of the app to try out: the longer nobody talks to a customer, the more the light goes. */
export function Try() {
  const still = useReducedMotion();
  const [days, set] = useState(0);
  const run = useRef<{ stop: () => void }>(null);
  useEffect(() => {
    run.current = animate(0, SHOW, { duration: still ? 0 : 2.6, delay: still ? 0 : 0.7, ease: [0.4, 0, 0.2, 1], onUpdate: (v) => set(Math.round(v)) });
    return () => run.current?.stop();
  }, [still]);
  const score = cool(days);
  const heat = heatOf(score);
  const next = NEXT[heat];
  // The light goes from full to nothing over the scores the slider can reach.
  const light = Math.max(0, Math.min(100, Math.round(((score - 28) / 69) * 100)));
  return (
    <section aria-label="Try it: how a customer goes cold" className="overflow-hidden rounded-3xl border bg-sheet shadow-[0_24px_60px_-32px_rgb(20_24_36/0.35)]">
      <Peaks light={light} className="block h-44 w-full sm:h-52" />
      <div className="grid gap-5 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Face name="Ines Duarte" className="size-12" />
          <div className="min-w-0 flex-1 leading-snug">
            <p className="text-[1.0625rem] font-semibold tracking-[-0.02em]">Ines Duarte</p>
            <p className="text-soft">Casa Verde</p>
          </div>
          <div className="text-right leading-snug">
            <p className="text-[1.625rem] leading-none font-semibold tracking-[-0.04em]">{score}</p>
            <p className={cn("mt-1 inline-flex h-5 items-center rounded-md px-1.5 text-xs font-medium", HEATS[heat].chip)}>{HEATS[heat].label}</p>
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <span id="quiet">Days since anybody spoke to Ines</span>
            <b className="text-base">{days === 0 ? "today" : count(days, "day")}</b>
          </div>
          <Slider
            aria-labelledby="quiet"
            min={0}
            max={MOST}
            value={[days]}
            onValueChange={(v) => {
              run.current?.stop();
              set(Array.isArray(v) ? v[0] : v);
            }}
            className="mt-3 [&_[data-slot=slider-range]]:bg-transparent [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:cursor-grab [&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:shadow-[0_0_0_1px_rgb(20_24_36/0.12),0_3px_8px_rgb(20_24_36/0.28)] [&_[data-slot=slider-track]]:h-2.5! [&_[data-slot=slider-track]]:bg-[linear-gradient(90deg,#f0523d,#f58a3c_22%,#f7cf73_48%,#9fc3df_74%,#4a9fe0)]"
          />
        </div>
        <div aria-live="polite" className="h-[3.75rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={heat} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }} className="flex items-center gap-3 border-t pt-4">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", next.look)}>
                <Icon of={next.icon} className="size-5" />
              </span>
              <span className="leading-snug">
                <span className="block font-semibold">{next.title}</span>
                <span className="block text-soft">{next.text}</span>
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
