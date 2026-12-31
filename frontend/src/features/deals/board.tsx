"use client";

import { DndContext, type DragEndEvent, DragOverlay, MouseSensor, pointerWithin, rectIntersection, TouchSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { ChampionIcon, ThumbsDownIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { Icon } from "@/components/icon";
import { Money } from "@/components/num";
import { Rise } from "@/components/rise";
import { Lost } from "@/features/deal/lost";
import { act } from "@/lib/act";
import { eur } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Deal, Stage } from "@/lib/types";
import { OPEN, STAGE_HUE } from "@/lib/words";
import { useMoveDealMutation } from "@/store/api";
import { CardFace, DealCard } from "./card";

function Column({ stage, deals, place, children }: { stage: Stage; deals: Deal[]; place: number; children: React.ReactNode }) {
  const { at } = useTeam();
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const { label, chance } = at(stage);
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className={cn("come flex w-[min(17rem,80vw)] shrink-0 snap-start flex-col rounded-2xl bg-page p-2 transition-colors @4xl:w-auto @4xl:shrink dark:bg-well/60", isOver && "bg-tint outline-2 outline-main dark:bg-tint")}
      style={{ animationDelay: `${place * 50}ms` }}
    >
      <header className="px-1.5 pt-1.5 pb-3">
        <div className="flex items-center gap-2">
          <span aria-hidden className={cn("size-2 rounded-full", STAGE_HUE[stage])} />
          <h2 className="text-sm">
            {label} <span className="ml-0.5 font-normal text-soft">{deals.length}</span>
          </h2>
          <Money short cents={deals.reduce((s, d) => s + d.cents, 0)} className="ml-auto font-semibold" />
        </div>
        <p className="mt-1 text-[0.8125rem] text-soft" title={`Of a hundred deals at this stage, ${chance} are won`}>
          {chance}% of them are won
        </p>
      </header>
      <ul className="grid min-h-24 flex-1 grid-cols-1 content-start gap-2">{children}</ul>
    </section>
  );
}

function Target({ id, icon, look, children }: { id: Stage; icon: IconSvgElement; look: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("flex h-14 w-[min(13rem,42vw)] items-center justify-center gap-2.5 rounded-xl border-2 border-dashed text-base font-semibold transition-all", isOver ? cn("scale-105 border-transparent", look) : "border-white/30 text-white/85")}>
      <Icon of={icon} className="size-5" />
      {children}
    </div>
  );
}

/** Deals as cards, from the first word to the terms. Won and lost come up from below while a card is carried. */
export function Board({ deals }: { deals: Deal[] }) {
  const { manager, me } = useTeam();
  const ink = useInk();
  const [move] = useMoveDealMutation();
  const [carried, carry] = useState<Deal | null>(null);
  const [losing, lose] = useState<Deal | null>(null);
  const sparks = useRef<ClickSparkHandle>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));

  async function go(d: Deal, to: Stage) {
    if (to === d.stage) return;
    if (to === "lost") return lose(d);
    const ok = await act(move({ id: d.id, from: d.stage, to }), to === "won" ? `${d.account} is won. ${eur(d.cents)} is booked.` : undefined);
    if (ok && to === "won") sparks.current?.spark(innerWidth / 2, innerHeight - 90);
  }
  function drop({ over }: DragEndEvent) {
    if (carried && over) void go(carried, over.id as Stage);
    carry(null);
  }

  const columns = OPEN.map((stage) => ({ stage, here: deals.filter((d) => d.stage === stage).sort((a, b) => a.closesOn.localeCompare(b.closesOn)) }));
  useOrder("Deal", columns.flatMap((c) => c.here.map((d) => `deal.${d.id}`)));

  return (
    <>
      <DndContext
        id="board"
        sensors={sensors}
        collisionDetection={(a) => {
          const under = pointerWithin(a);
          return under.length ? under : rectIntersection(a);
        }}
        onDragStart={({ active }) => carry(deals.find((d) => d.id === active.id) ?? null)}
        onDragEnd={drop}
        onDragCancel={() => carry(null)}
      >
        <div className="no-bar bleed flex snap-x scroll-px-(--pad) items-start gap-2.5 overflow-x-auto pb-1 @4xl:mx-0 @4xl:grid @4xl:snap-none @4xl:grid-cols-4 @4xl:gap-3 @4xl:overflow-visible @4xl:px-0">
          {columns.map(({ stage, here }, i) => (
            <Column key={stage} stage={stage} deals={here} place={i}>
              {here.map((d) => (
                <DealCard key={d.id} deal={d} mayMove={manager || d.ownerId === me.id} onMove={(to) => void go(d, to)} />
              ))}
              {!here.length && <li className="grid h-20 place-items-center rounded-xl border border-dashed border-ink/15 text-soft">No deal is here</li>}
            </Column>
          ))}
        </div>
        <Rise show={!!carried} label="Close the deal">
          <Target id="won" icon={ChampionIcon} look="bg-[#3ecf95] text-[#06281b]">
            Won
          </Target>
          <Target id="lost" icon={ThumbsDownIcon} look="bg-[#ff8ea2] text-[#2c0612]">
            Lost
          </Target>
        </Rise>
        {createPortal(<DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" }}>{carried && <CardFace deal={carried} lifted />}</DragOverlay>, document.body)}
      </DndContext>
      {createPortal(
        <div className="pointer-events-none fixed inset-0 z-50" aria-hidden>
          <ClickSpark ref={sparks} sparkColor={[ink.glow, ink.main, ink.amber]} sparkCount={22} sparkRadius={130} sparkSize={20} className="size-full" />
        </div>,
        document.body,
      )}
      <Lost deal={losing} onClose={() => lose(null)} />
    </>
  );
}
