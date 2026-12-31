"use client";

import { Add01Icon, Delete02Icon, DragDropVerticalIcon, MinusSignIcon } from "@hugeicons/core-free-icons";
import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { Icon } from "@/components/icon";
import { MoneyInput } from "@/components/money";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { eur } from "@/lib/format";
import { useTeam } from "@/lib/team";
import type { Line } from "@/lib/types";

/** A line that knows itself, so it can be moved without losing what is typed. */
export type Row = Line & { key: number };
let last = 0;
export const rowOf = (l: Line): Row => ({ ...l, key: ++last });

const MOST = 20;
const cell = "h-9 min-w-0 rounded-lg border border-transparent bg-transparent px-2 outline-none hover:border-ink/12 focus:border-ring focus:ring-3 focus:ring-ring/50 max-sm:border-ink/12 max-sm:text-base";

function One({ row: l, n, put, drop, move }: { row: Row; n: number; put: (change: Partial<Line>) => void; drop: () => void; move: (by: number) => void }) {
  const drag = useDragControls();
  const what = l.name || `line ${n}`;
  const qty = (q: number) => put({ qty: Math.min(10_000, Math.max(1, q)) });
  return (
    <Reorder.Item
      value={l}
      dragListener={false}
      dragControls={drag}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="relative overflow-hidden border-b bg-sheet"
    >
      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 py-2.5 @2xl:grid-cols-[1.25rem_minmax(0,1fr)_7rem_8rem_6.5rem_2rem] @2xl:items-center">
        <button
          type="button"
          aria-label={`Move ${what}. Use the arrow keys.`}
          title="Drag to move"
          onPointerDown={(e) => drag.start(e)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            move(e.key === "ArrowUp" ? -1 : 1);
          }}
          className="grid h-9 cursor-grab touch-none place-items-center rounded-md text-soft/60 outline-none hover:text-ink focus-visible:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
        >
          <Icon of={DragDropVerticalIcon} className="size-4" />
        </button>
        <div className="grid gap-0.5 max-sm:gap-1.5">
          <input aria-label={`Name of line ${n}`} placeholder="What it is" maxLength={80} value={l.name} onChange={(e) => put({ name: e.target.value })} className={`${cell} font-medium sm:h-7`} />
          <input aria-label={`Details of ${what}`} placeholder="A few words about it" maxLength={140} value={l.detail} onChange={(e) => put({ detail: e.target.value })} className={`${cell} text-[0.8125rem] text-soft focus:text-ink sm:h-6`} />
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Take ${what} out`} onClick={drop} className="text-soft hover:text-warn-ink @2xl:order-last">
          <Icon of={Delete02Icon} className="size-4" />
        </Button>
        <div className="col-start-2 flex flex-wrap items-center gap-2 @2xl:contents">
          <div className="flex h-9 w-28 items-center rounded-lg border border-ink/12 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 @2xl:w-full">
            <button type="button" aria-label={`One ${what} less`} disabled={l.qty <= 1} onClick={() => qty(l.qty - 1)} className="grid h-full w-8 shrink-0 place-items-center text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40">
              <Icon of={MinusSignIcon} className="size-3.5" />
            </button>
            <input aria-label={`How many ${what}`} inputMode="numeric" value={l.qty || ""} onChange={(e) => put({ qty: Math.min(10_000, Number(e.target.value.replace(/\D/g, ""))) })} onBlur={() => qty(l.qty)} className="w-full min-w-0 bg-transparent text-center font-medium outline-none max-sm:text-base" />
            <button type="button" aria-label={`One ${what} more`} onClick={() => qty(l.qty + 1)} className="grid h-full w-8 shrink-0 place-items-center text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
              <Icon of={Add01Icon} className="size-3.5" />
            </button>
          </div>
          <MoneyInput aria-label={`Price of one ${what}`} value={l.cents} onChange={(cents) => put({ cents })} className="h-9 w-32 @2xl:w-full" />
          <b className="ml-auto text-right @2xl:ml-0">{eur(l.qty * l.cents)}</b>
        </div>
      </div>
    </Reorder.Item>
  );
}

/** What the customer gets. A line comes from the price list, or is written by hand. */
export function Lines({ rows, onChange }: { rows: Row[]; onChange: (rows: Row[]) => void }) {
  const { products } = useTeam();
  const add = (l: Line) => onChange([...rows, rowOf(l)]);
  return (
    <div className="@container">
      <div aria-hidden className="hidden grid-cols-[1.25rem_minmax(0,1fr)_7rem_8rem_6.5rem_2rem] gap-x-2 border-b pb-2 text-[0.8125rem] text-soft @2xl:grid">
        <span className="col-start-2 pl-2">Product or job</span>
        <span className="text-center">How many</span>
        <span className="pl-3">Each</span>
        <span className="text-right">Together</span>
      </div>
      <Reorder.Group axis="y" values={rows} onReorder={onChange} className="grid">
        <AnimatePresence initial={false}>
          {rows.map((l, i) => (
            <One
              key={l.key}
              row={l}
              n={i + 1}
              put={(change) => onChange(rows.map((r) => (r.key === l.key ? { ...r, ...change } : r)))}
              drop={() => onChange(rows.filter((r) => r.key !== l.key))}
              move={(by) => {
                const to = i + by;
                if (to >= 0 && to < rows.length) onChange(rows.toSpliced(i, 1).toSpliced(to, 0, l));
              }}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <DropdownMenu>
        <DropdownMenuTrigger disabled={rows.length >= MOST} render={<Button type="button" variant="outline" size="sm" className="mt-3" />}>
          <Icon of={Add01Icon} />
          Add a line
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          {products.map((p) => (
            <DropdownMenuItem key={p.name} onClick={() => add({ name: p.name, detail: p.detail, qty: 1, cents: p.cents })} className="items-start">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{p.name}</span>
                <span className="block text-[0.8125rem] leading-snug text-soft">{p.detail}</span>
              </span>
              <span className="font-medium">{eur(p.cents)}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => add({ name: "", detail: "", qty: 1, cents: 0 })}>Something else</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
