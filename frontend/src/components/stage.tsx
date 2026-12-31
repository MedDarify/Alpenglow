"use client";

import { cn } from "cn";
import { useTeam } from "@/lib/team";
import type { Stage } from "@/lib/types";
import { OPEN, STAGE_HUE } from "@/lib/words";

/** Where a deal is, as a dot in the colour of the stage and its name. */
export function StageTag({ stage, className }: { stage: Stage; className?: string }) {
  const { at } = useTeam();
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium whitespace-nowrap", className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STAGE_HUE[stage])} />
      {at(stage).label}
    </span>
  );
}

/** The way of a deal in four steps. With `onPick` a step can be pressed. */
export function StageSteps({ stage, onPick, className }: { stage: Stage; onPick?: (to: Stage) => void; className?: string }) {
  const { at } = useTeam();
  const now = stage === "won" ? OPEN.length : OPEN.indexOf(stage);
  return (
    <ol className={cn("grid grid-cols-4 gap-1", className)}>
      {OPEN.map((s, i) => {
        const inner = (
          <>
            <span aria-hidden className={cn("block h-1.5 rounded-full transition-colors duration-500", stage === "won" ? "bg-good" : i <= now ? STAGE_HUE[s] : "bg-groove group-hover:bg-lead/50")} />
            <span className={cn("mt-1.5 block truncate text-xs", i === now ? "font-semibold" : "text-soft group-hover:text-ink")}>{at(s).label}</span>
          </>
        );
        return (
          <li key={s} aria-current={i === now ? "step" : undefined} className="min-w-0">
            {onPick && i !== now ? (
              <button onClick={() => onPick(s)} title={`Move to ${at(s).label}`} className="group block w-full rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                {inner}
              </button>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ol>
  );
}
