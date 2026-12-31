"use client";

import { Add01Icon, ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { useWho, Whose } from "@/components/whose";
import { addDays, count, dated, dayNumber, long, short } from "@/lib/format";
import { useMedia } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";
import { hours, lay, minutes, mondayOf } from "@/lib/week";
import { useEventsQuery } from "@/store/api";
import { EventBox } from "./event";

/** An hour is so high, in rem. */
const HIGH = 3.5;
const weekend = (day: string) => (dayNumber(day) + 3) % 7 > 4;

/** The minute it is now at the company, for the line across today. */
function useMinute() {
  const [at, set] = useState(() => minutes(new Date().toISOString()));
  useEffect(() => {
    const t = setInterval(() => set(minutes(new Date().toISOString())), 30_000);
    return () => clearInterval(t);
  }, []);
  return at;
}

function DayName({ day, today, onPick, picked }: { day: string; today: string; onPick?: () => void; picked?: boolean }) {
  const [name, n] = [dated(day).slice(0, 3), Number(day.slice(8))];
  const inner = (
    <>
      <span className={cn("text-[0.8125rem]", day === today ? "font-semibold text-main" : "text-soft")}>{name}</span>
      <span className={cn("grid size-7 place-items-center rounded-lg text-[0.9375rem] font-semibold", day === today && "bg-go text-on-go", picked && day !== today && "bg-tint text-tint-ink")}>{n}</span>
    </>
  );
  return onPick ? (
    <button aria-label={dated(day)} aria-pressed={picked} onClick={onPick} className="flex flex-col items-center gap-0.5 rounded-lg py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {inner}
    </button>
  ) : (
    <span aria-label={dated(day)} className="flex items-center justify-center gap-1.5 py-2">
      {inner}
    </span>
  );
}

export function CalendarView() {
  const { get, set } = useAddress();
  const { today } = useTeam();
  const who = useWho(true);
  const wide = useMedia("(min-width: 48rem)");
  const now = useMinute();
  const asked = get("day");
  const day = asked && /^\d{4}-\d\d-\d\d$/.test(asked) && Number.isFinite(Date.parse(asked)) ? asked : today;
  const monday = mondayOf(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const { currentData, data: before, error, refetch } = useEventsQuery({ from: monday, to: week[6] });
  const events = (currentData ?? before)?.filter((e) => !who || !e.ownerId || e.ownerId === who);
  const laid = week.map((d) => lay(events ?? [], d));
  // Saturday and Sunday take no room when nothing happens there.
  const days = wide ? week.filter((d, i) => !weekend(d) || laid[i].length > 0 || d === day) : [day];
  const [from, to] = hours(days.flatMap((d) => laid[week.indexOf(d)]));
  const total = new Set((wide ? laid.flat() : laid[week.indexOf(day)]).map((l) => l.event.id)).size;
  const go = (d: string) => set({ day: d === today ? null : d });
  const y = (minute: number) => `${((minute - from * 60) / 60) * HIGH}rem`;

  return (
    <div className="grid grid-cols-1 gap-5">
      <Head
        title="Calendar"
        right={
          <>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" aria-label={wide ? "The week before" : "The day before"} onClick={() => go(addDays(day, wide ? -7 : -1))}>
                <Icon of={ArrowLeft01Icon} />
              </Button>
              <Button variant="outline" disabled={wide ? monday === mondayOf(today) : day === today} onClick={() => go(today)}>
                {wide ? "This week" : "Today"}
              </Button>
              <Button variant="outline" size="icon" aria-label={wide ? "The next week" : "The next day"} onClick={() => go(addDays(day, wide ? 7 : 1))}>
                <Icon of={ArrowRight01Icon} />
              </Button>
            </div>
            <Whose own />
            <Button className="max-md:hidden" onClick={() => set({ new: "event", ...(day >= today && { at: day }) }, "push")}>
              <Icon of={Add01Icon} />
              Plan something
            </Button>
          </>
        }
      >
        {wide ? `${short(monday)} to ${long(week[6])}` : dated(day)}
        {events && `, ${total ? count(total, "event") : "nothing planned"}`}. All times are UTC.
      </Head>
      {!wide && (
        <div className="grid grid-cols-7">
          {week.map((d) => (
            <DayName key={d} day={d} today={today} picked={d === day} onPick={() => go(d)} />
          ))}
        </div>
      )}
      {error && !events ? (
        <Trouble error={error} again={refetch} />
      ) : !events ? (
        <Wait className="h-[34rem]" />
      ) : (
        <div className="bleed -mb-12 px-0! max-lg:-mb-28">
          {wide && (
            <div className="sticky top-0 z-20 grid border-y bg-sheet pl-14 max-lg:top-14" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((d) => (
                <DayName key={d} day={d} today={today} />
              ))}
            </div>
          )}
          <div className={cn("relative grid pl-14", !wide && "border-t")} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`, height: `${(to - from) * HIGH}rem` }}>
            {Array.from({ length: to - from }, (_, i) => (
              <div key={i} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-line first:border-0" style={{ top: `${i * HIGH}rem` }}>
                {i > 0 && <span className="absolute -top-2.5 left-0 w-11 bg-sheet pr-1 text-right text-xs text-soft">{String(from + i).padStart(2, "0")}:00</span>}
              </div>
            ))}
            {days.map((d) => (
              <div key={d} data-day={d} role="group" aria-label={dated(d)} className={cn("relative min-w-0 border-l border-line", d === today && "bg-picked/50")}>
                {/* A press on an empty place plans something there. For the keyboard there is the button above. */}
                <div
                  aria-hidden
                  className="absolute inset-0"
                  onClick={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    const at = from * 60 + Math.floor((((e.clientY - box.top) / box.height) * (to - from) * 60) / 30) * 30;
                    set({ new: "event", at: `${d}T${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}` }, "push");
                  }}
                />
                {laid[week.indexOf(d)].map((l) => (
                  <EventBox key={l.event.id} laid={l} day={d} days={days} all={!who} style={{ top: y(l.from), height: `calc(${((l.to - l.from) / 60) * HIGH}rem - 2px)`, left: `calc(${(l.place / l.of) * 100}% + 2px)`, width: `calc(${100 / l.of}% - 4px)` }} hour={HIGH} />
                ))}
                {d === today && now >= from * 60 && now <= to * 60 && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-glow" style={{ top: y(now) }}>
                    <span className="absolute -top-[0.3125rem] -left-1 size-2 rounded-full bg-glow" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
