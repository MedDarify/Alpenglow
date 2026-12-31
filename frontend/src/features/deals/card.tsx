"use client";

import { useDraggable } from "@dnd-kit/core";
import { ChampionIcon, Clock01Icon, MoreHorizontalIcon, ThumbsDownIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Face, Mark } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Chip } from "@/components/state";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { count, eur0, eurShort, near } from "@/lib/format";
import { Open, useRecord } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Deal, Stage } from "@/lib/types";
import { OPEN, QUOTES } from "@/lib/words";

/** After so many days without a word a deal needs somebody. */
export const QUIET = 14;

/** How a card looks. The one that is carried looks the same, only lifted. */
export function CardFace({ deal: d, lifted, now, menu }: { deal: Deal; lifted?: boolean; now?: boolean; menu?: React.ReactNode }) {
  const { person, today } = useTeam();
  const owner = person(d.ownerId);
  return (
    <div className={cn("rounded-xl border bg-sheet p-3 text-left transition-colors", lifted ? "rotate-2 cursor-grabbing border-main shadow-lift" : now ? "border-main bg-picked" : "group-hover:border-ink/25")}>
      <div className="flex items-start gap-2.5">
        <Mark name={d.account} className="size-8" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-semibold">{d.account}</p>
          <p className="mt-0.5 truncate text-[0.8125rem] text-soft">{d.name}</p>
        </div>
        {menu}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="text-base leading-none font-semibold tracking-[-0.03em]">{eur0(d.cents)}</p>
        <span className="flex items-center gap-1.5 text-[0.8125rem] font-medium">
          <HeatDot score={d.warmth} />
          {d.warmth}
        </span>
      </div>
      <div className="mt-2.5 flex min-h-6 items-center gap-1.5 text-[0.8125rem] text-soft">
        <span className={cn("whitespace-nowrap", d.late && "font-medium text-amber-ink")}>{d.late ? `late, ${near(d.closesOn, today)}` : near(d.closesOn, today)}</span>
        {d.quote && d.quote !== "old" && (
          <Chip className={cn("h-5 px-1.5 text-xs", QUOTES[d.quote].chip)} title={`Quote: ${QUOTES[d.quote].label.toLowerCase()}`}>
            {QUOTES[d.quote].short}
          </Chip>
        )}
        {d.quiet >= QUIET && (
          <span className="flex items-center gap-1 text-cold-ink" title={`Nobody talked for ${count(d.quiet, "day")}`}>
            <Icon of={Clock01Icon} className="size-3.5" />
            {d.quiet}
            <span className="sr-only"> days quiet</span>
          </span>
        )}
        {owner && (
          <span className="ml-auto" title={owner.name}>
            <Face name={owner.name} className="block size-6" />
            <span className="sr-only">{owner.name}</span>
          </span>
        )}
      </div>
    </div>
  );
}

/** A deal on the board. It can be dragged, and the menu does the same for the keyboard. */
export function DealCard({ deal: d, mayMove, onMove }: { deal: Deal; mayMove: boolean; onMove: (to: Stage) => void }) {
  const { at } = useTeam();
  const { now } = useRecord();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: d.id, disabled: !mayMove });
  const still = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <li ref={setNodeRef} {...listeners} className={cn("group relative touch-manipulation rounded-xl transition-opacity select-none [-webkit-touch-callout:none]", mayMove && "cursor-grab", isDragging && "opacity-35")}>
      <Open kind="deal" id={d.id} draggable={false} className="absolute inset-0 z-1 cursor-[inherit] rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring" aria-label={`${d.account}, ${d.name}, ${eurShort(d.cents)}`} />
      <CardFace
        deal={d}
        now={now?.id === d.id}
        menu={
          mayMove && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    aria-label={`Move ${d.account}`}
                    onPointerDown={still}
                    onMouseDown={still}
                    onTouchStart={still}
                    className="relative z-2 -mt-1 -mr-1 grid size-7 place-items-center rounded-md text-soft outline-none hover:bg-well hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-well"
                  />
                }
              >
                <Icon of={MoreHorizontalIcon} className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Move to</DropdownMenuLabel>
                  {OPEN.filter((s) => s !== d.stage).map((s) => (
                    <DropdownMenuItem key={s} onClick={() => onMove(s)}>
                      {at(s).label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onMove("won")}>
                  <Icon of={ChampionIcon} className="text-good" />
                  {at("won").label}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMove("lost")}>
                  <Icon of={ThumbsDownIcon} className="text-warn-ink" />
                  {at("lost").label}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    </li>
  );
}
