"use client";

import { ArrowUp02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Segment } from "@/components/segment";
import { Button } from "@/components/ui/button";
import { clock, near } from "@/lib/format";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Doing, DoingKind, NewDoing } from "@/lib/types";
import { DOINGS } from "@/lib/words";

const KINDS: DoingKind[] = ["call", "meeting", "note"];

/** Writes down what happened. A call or a meeting makes the customer warmer. What it was is asked when there is something to save. */
export function LogForm({ onSave, className }: { onSave: (what: NewDoing) => Promise<boolean>; className?: string }) {
  const [kind, setKind] = useState<DoingKind>("call");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className={cn("rounded-xl bg-well p-1.5 focus-within:ring-3 focus-within:ring-ring/40", className)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        setBusy(true);
        if (await onSave({ kind, text })) setText("");
        setBusy(false);
      }}
    >
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Write down what you talked about"
          placeholder="Write down what you talked about"
          rows={1}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
          className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 outline-none placeholder:text-soft max-sm:text-base"
        />
        <Button type="submit" size="icon-sm" aria-label="Write it down" disabled={busy || !text.trim()}>
          <Icon of={ArrowUp02Icon} />
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {!!text.trim() && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
            <div className="flex items-center gap-2 px-2 pt-1.5 text-soft">
              It was a
              <span className="rounded-[10px] ring-1 ring-ink/10">
                <Segment label="What it was" items={KINDS.map((k) => ({ value: k, label: DOINGS[k].label }))} value={kind} onChange={(k) => setKind(k as DoingKind)} />
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

/** What happened, the newest first. */
export function Timeline({ doings, deals, first = 8, className }: { doings: Doing[]; deals?: boolean; first?: number; className?: string }) {
  const { person, today } = useTeam();
  const [all, showAll] = useState(false);
  if (!doings.length) return <p className={cn("mt-3 text-soft", className)}>Nothing is written down yet.</p>;
  const shown = all ? doings : doings.slice(0, first);
  return (
    <div className={cn("mt-4", className)}>
      <ol className="grid">
        {shown.map((d, i) => {
          const { icon, label, look } = DOINGS[d.kind];
          return (
            <li key={d.id} className="relative flex gap-3 pb-4 last:pb-0">
              {i < shown.length - 1 && <span aria-hidden className="absolute top-6 bottom-0 left-[0.5625rem] w-px bg-line" />}
              <span title={label} className={cn("pt-px", look)}>
                <Icon of={icon} />
                <span className="sr-only">{label}</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words">{d.text}</p>
                <p className="mt-0.5 text-[0.8125rem] text-soft">
                  {person(d.personId)?.name ?? d.contact ?? "The customer"}, {near(d.at.slice(0, 10), today)} at {clock(d.at)}
                  {deals && d.deal && d.dealId && (
                    <>
                      {", "}
                      <Open kind="deal" id={d.dealId} className="rounded-sm underline underline-offset-3 outline-none decoration-ink/25 hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
                        {d.deal.split(", ").slice(1).join(", ") || d.deal}
                      </Open>
                    </>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {doings.length > first && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => showAll(!all)}>
          {all ? "Show less" : `Show all ${doings.length}`}
        </Button>
      )}
    </div>
  );
}
