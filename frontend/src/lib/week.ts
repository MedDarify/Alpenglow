import { addDays, DAY, dayNumber } from "./format";
import type { Event } from "./types";

/** The Monday of the week a day is in. */
export const mondayOf = (day: string) => addDays(day, -((dayNumber(day) + 3) % 7));
/** Minutes since midnight. */
export const minutes = (at: string) => Math.floor((Date.parse(at) % DAY) / 60_000);
/** "2026-12-31" and "10:00" as the server reads it. */
export const moment = (day: string, time: string) => new Date(`${day}T${time}:00Z`).toISOString();

export type Laid = { event: Event; from: number; to: number; place: number; of: number };

/**
 * Puts the events of one day beside each other when they overlap. Each one takes the first free place, and everything that
 * hangs together shares the same number of places. Times are minutes of that day.
 */
export function lay(events: Event[], day: string): Laid[] {
  const start = dayNumber(day) * DAY;
  const at = (t: string) => Math.min(24 * 60, Math.max(0, (Date.parse(t) - start) / 60_000));
  const all = events
    .map((event) => ({ event, from: at(event.startsAt), to: at(event.endsAt), place: 0, of: 1 }))
    .filter((e) => e.to > e.from)
    .sort((a, b) => a.from - b.from || b.to - a.to);
  let group: Laid[] = [];
  let free: number[] = []; // when each place is free again
  const close = () => {
    for (const e of group) e.of = free.length;
    [group, free] = [[], []];
  };
  for (const e of all) {
    if (group.length && free.every((t) => t <= e.from)) close();
    const place = free.findIndex((t) => t <= e.from);
    e.place = place < 0 ? free.length : place;
    free[e.place] = e.to;
    group.push(e);
  }
  close();
  return all;
}

/** The hours the calendar shows: a working day, and more when something lies outside of it. */
export function hours(laid: Laid[]): [number, number] {
  const from = Math.min(8 * 60, ...laid.map((e) => e.from));
  const to = Math.max(18 * 60, ...laid.map((e) => e.to));
  return [Math.floor(from / 60), Math.ceil(to / 60)];
}

export const SNAP = 15;
/** Where an event starts after it was dragged: on a quarter of an hour, and inside of the day. */
export const dropped = (from: number, long: number, by: number) => Math.min(24 * 60 - long, Math.max(0, Math.round((from + by) / SNAP) * SNAP));
