"use client";

import { ArrowExpand01Icon, ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DealPanel } from "@/features/deal/panel";
import { CompanyPanel } from "@/features/people/company";
import { PersonPanel } from "@/features/people/person";
import { type Kind, PLACES, useRecord } from "@/lib/record";

const NAME: Record<Kind, string> = { contact: "Person", deal: "Deal", company: "Company" };
const INSIDE = { contact: PersonPanel, deal: DealPanel, company: CompanyPanel };

/** Not while somebody types, and not under a window or a menu. */
const busy = (t: EventTarget | null) => (t instanceof HTMLElement && !!t.closest("input, textarea, select, [contenteditable]")) || !!document.querySelector("[role=dialog]:not([data-record]), [role=alertdialog], [role=menu], [role=listbox]");

function Inside() {
  const { now, order, show, close } = useRecord();
  const at = now ? order.keys.indexOf(now.key) : -1;
  const before = at > 0 ? order.keys[at - 1] : undefined;
  const after = at >= 0 ? order.keys[at + 1] : undefined;

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || busy(e.target)) return;
      if (e.key === "Escape") close();
      if (e.key === "j" && after) show(after, "replace");
      if (e.key === "k" && before) show(before, "replace");
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [after, before, show, close]);

  if (!now) return null;
  const One = INSIDE[now.kind];
  return (
    <>
      <div className="sticky top-0 z-10 flex h-14 items-center gap-0.5 border-b bg-sheet px-3 text-soft">
        {at >= 0 && order.keys.length > 1 && (
          <>
            <Button variant="ghost" size="icon-sm" aria-label="The one before" title="Before, or press K" disabled={!before} onClick={() => before && show(before, "replace")}>
              <Icon of={ArrowLeft01Icon} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="The next one" title="Next, or press J" disabled={!after} onClick={() => after && show(after, "replace")}>
              <Icon of={ArrowRight01Icon} />
            </Button>
          </>
        )}
        <span className="flex-1 truncate px-1.5">{at >= 0 ? `${order.label}, ${at + 1} of ${order.keys.length}` : NAME[now.kind]}</span>
        <Link href={`${PLACES[now.kind]}/${now.id}`} aria-label="Open the whole page" title="Open the whole page" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
          <Icon of={ArrowExpand01Icon} />
        </Link>
        <Button variant="ghost" size="icon-sm" aria-label="Close" title="Close, or press Escape" onClick={close}>
          <Icon of={Cancel01Icon} />
        </Button>
      </div>
      <motion.div key={now.key} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.24, ease: "easeOut" }} className="grid grid-cols-1 gap-6 p-5 pb-10">
        <One id={now.id} />
      </motion.div>
    </>
  );
}

/** What was picked in a list, beside the list. On a narrow screen it comes over it from the right. */
export function Panel() {
  const { now, wide, close } = useRecord();
  if (wide)
    return (
      now && (
        <aside aria-label="What is open" className="no-print no-bar sticky top-0 h-dvh overflow-y-auto overscroll-contain border-l bg-sheet">
          <Inside />
        </aside>
      )
    );
  return (
    <Sheet open={!!now} onOpenChange={(o) => !o && close()}>
      <SheetContent data-record showCloseButton={false} className="no-bar w-full! gap-0 overflow-y-auto overscroll-contain sm:max-w-[26rem]!">
        <SheetTitle className="sr-only">{now && NAME[now.kind]}</SheetTitle>
        <Inside />
      </SheetContent>
    </Sheet>
  );
}
