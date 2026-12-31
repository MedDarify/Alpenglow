"use client";

import { Coins01Icon, Delete02Icon, Location01Icon, PencilEdit02Icon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useRef, useState } from "react";
import { Face, Mark } from "@/components/face";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { act } from "@/lib/act";
import { clock, dated, first, weekday } from "@/lib/format";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { Event } from "@/lib/types";
import { dropped, type Laid, moment } from "@/lib/week";
import { EVENTS } from "@/lib/words";
import { useDropEventMutation, useSaveEventMutation } from "@/store/api";
import { EventForm } from "./form";

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const row = "flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function About({ event: e, mine, onEdit, onClose }: { event: Event; mine: boolean; onEdit: () => void; onClose: () => void }) {
  const { person } = useTeam();
  const [drop, { isLoading }] = useDropEventMutation();
  const owner = person(e.ownerId);
  return (
    <>
      <div className="flex gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", EVENTS[e.kind].ground)}>
          <Icon of={EVENTS[e.kind].icon} />
        </span>
        <div className="min-w-0 leading-snug">
          <PopoverTitle className="text-[0.9375rem] font-semibold">{e.title}</PopoverTitle>
          <p className="text-soft">
            {dated(e.startsAt)}, {clock(e.startsAt)} to {clock(e.endsAt)}
          </p>
        </div>
      </div>
      <div className="grid gap-2 border-t pt-3">
        {e.contact && (
          <Open kind="contact" id={e.contact.id} className={cn(row, "hover:underline hover:underline-offset-4")} onClickCapture={onClose}>
            <Face name={e.contact.name} className="size-6" />
            <span className="min-w-0 truncate">
              <span className="font-medium">{e.contact.name}</span> <span className="text-soft">{e.contact.account}</span>
            </span>
          </Open>
        )}
        {e.dealId && e.deal && (
          <Open kind="deal" id={e.dealId} className={cn(row, "hover:underline hover:underline-offset-4")} onClickCapture={onClose}>
            <span className="grid size-6 place-items-center text-terms">
              <Icon of={Coins01Icon} />
            </span>
            <span className="truncate">{e.deal}</span>
          </Open>
        )}
        {e.place && (
          <p className={row}>
            <span className="grid size-6 place-items-center text-soft">
              <Icon of={Location01Icon} />
            </span>
            {e.place}
          </p>
        )}
        <p className={row}>
          {owner ? (
            <Face name={owner.name} className="size-6" />
          ) : (
            <span className="grid size-6 place-items-center text-soft">
              <Icon of={UserMultiple02Icon} />
            </span>
          )}
          {owner?.name ?? "The whole team"}
        </p>
      </div>
      {mine && (
        <div className="flex gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Icon of={PencilEdit02Icon} />
            Change
          </Button>
          <Button variant="ghost" size="sm" disabled={isLoading} className="text-warn-ink" onClick={() => void act(drop(e.id), `${e.title} is off the calendar.`)}>
            <Icon of={Delete02Icon} />
            Take it off
          </Button>
        </div>
      )}
    </>
  );
}

/** One event. A press says more, and it can be dragged to another time or day. */
export function EventBox({ laid: { event: e, from, to, of }, day, days, all, style, hour }: { laid: Laid; all: boolean; day: string; days: string[]; style: React.CSSProperties; hour: number }) {
  const { me, manager, person } = useTeam();
  const [save, { isLoading }] = useSaveEventMutation();
  const [open, show] = useState(false);
  const [editing, edit] = useState(false);
  const [to_, setTo] = useState<{ day: string; from: number; x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; wide: number; rem: number; moved: boolean } | null>(null);
  const mine = manager || e.ownerId === me.id;
  const long = to - from;
  const small = long <= 30;
  const tight = of > 2;
  const owner = person(e.ownerId);
  const at = to_?.from ?? from;

  const stop = async (keep: boolean) => {
    const moved = drag.current?.moved;
    drag.current = null;
    const goal = to_;
    if (moved && keep && goal && (goal.day !== day || goal.from !== from)) {
      const startsAt = moment(goal.day, hhmm(goal.from));
      const { title, kind, place, ownerId, contact, dealId } = e;
      await act(save({ id: e.id, title, kind, place, ownerId, contactId: contact?.id ?? null, dealId, startsAt, endsAt: new Date(Date.parse(startsAt) + long * 60_000).toISOString() }), `${e.title} is on ${weekday(goal.day)} at ${hhmm(goal.from)}.`);
    }
    setTo(null);
  };

  return (
    <>
      <Popover open={open} onOpenChange={show}>
        <PopoverTrigger
          render={
            <button
              title={tight ? `${e.title}, ${clock(e.startsAt)}${e.contact ? `, ${e.contact.account}` : ""}` : undefined}
              aria-label={`${e.title}, ${clock(e.startsAt)} to ${clock(e.endsAt)}${e.contact ? `, ${e.contact.account}` : ""}`}
              className={cn(
                "absolute z-1 flex touch-pan-y flex-col items-start overflow-hidden rounded-md px-2 text-left text-xs leading-tight shadow-[0_0_0_1.5px_var(--sheet)] outline-none select-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50",
                small ? "justify-center" : "py-1.5",
                tight && "px-1", tight && !small && "pt-1",
                EVENTS[e.kind].ground,
                open && "z-10 ring-2 ring-main",
                to_ && "z-20 cursor-grabbing opacity-90 shadow-lift",
                isLoading && "opacity-60",
              )}
              style={{ ...style, ...(to_ && { transform: `translate(${to_.x}px, ${to_.y}px)` }) }}
              onPointerDown={(ev) => {
                // A finger scrolls. A mouse or a pen can drag.
                if (!mine || ev.button !== 0 || ev.pointerType === "touch") return;
                const wide = ev.currentTarget.parentElement!.offsetWidth;
                drag.current = { x: ev.clientX, y: ev.clientY, wide, rem: parseFloat(getComputedStyle(document.documentElement).fontSize), moved: false };
                ev.currentTarget.setPointerCapture(ev.pointerId);
              }}
              onPointerMove={(ev) => {
                const d = drag.current;
                if (!d) return;
                const [dx, dy] = [ev.clientX - d.x, ev.clientY - d.y];
                if (!d.moved && Math.hypot(dx, dy) < 5) return;
                d.moved = true;
                show(false);
                const px = (hour * d.rem) / 60; // a minute in pixels
                const start = dropped(from, long, dy / px);
                const [i, n] = [days.indexOf(day), Math.round(dx / d.wide)];
                const goal = days[Math.min(days.length - 1, Math.max(0, i + n))];
                setTo({ day: goal, from: start, x: (days.indexOf(goal) - i) * d.wide, y: (start - from) * px });
              }}
              onPointerUp={() => void stop(true)}
              onPointerCancel={() => void stop(false)}
              onClickCapture={(ev) => {
                // The end of dragging is a click too, but not one that asks for more.
                if (!to_) return;
                ev.preventDefault();
                ev.stopPropagation();
              }}
            />
          }
        >
          {tight ? (
            // No room for words between so many: who goes, and where to.
            <span className="flex items-center gap-0.5">
              {owner && <Face name={owner.name} className="size-4" />}
              {e.contact && <Mark name={e.contact.account} className="size-4" />}
              {!owner && !e.contact && <Icon of={EVENTS[e.kind].icon} className="size-4" />}
            </span>
          ) : (
          <span className="w-full truncate font-semibold text-ink">
            {small && <span className="mr-1 font-medium opacity-80">{hhmm(at)}</span>}
            {e.title}
          </span>
          )}
          {!small && !(tight && long < 45) && (
            <span className="mt-0.5 w-full truncate">
              {hhmm(at)}
              {e.contact && !tight ? `, ${e.contact.account}` : ""}
            </span>
          )}
          {all && long >= 75 && owner && !tight && (
            <span className="mt-auto flex items-center gap-1.5">
              <Face name={owner.name} className="size-4" />
              {first(owner.name)}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" side="right" sideOffset={8} className="w-80 gap-3 p-4">
          <About
            event={e}
            mine={mine}
            onClose={() => show(false)}
            onEdit={() => {
              show(false);
              edit(true);
            }}
          />
        </PopoverContent>
      </Popover>
      <Modal title="Change the event" open={editing} onClose={() => edit(false)} wide>
        <EventForm event={e} onDone={() => edit(false)} />
      </Modal>
    </>
  );
}
