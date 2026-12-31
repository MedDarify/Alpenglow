"use client";

import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import type { Sample } from "@/lib/types";

/** The accounts of the sample company. One press opens it. */
export const Samples = ({ all, busy, onPick, className }: { all: Sample[]; busy: boolean; onPick: (s: Sample) => void; className?: string }) => (
  <ul className={cn("grid", className)}>
    {all.map((s) => (
      <li key={s.email}>
        <button disabled={busy} onClick={() => onPick(s)} className="group flex h-16 w-full items-center gap-3 rounded-lg px-2.5 text-left outline-none transition-colors hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60">
          <Face name={s.name} className="size-10" />
          <span className="min-w-0 flex-1 leading-snug">
            <span className="block truncate font-medium">{s.name}</span>
            <span className="block truncate text-[0.8125rem] text-soft">{s.title}</span>
          </span>
          <Icon of={ArrowRight01Icon} className="text-soft transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
        </button>
      </li>
    ))}
  </ul>
);
