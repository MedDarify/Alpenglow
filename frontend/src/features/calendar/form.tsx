"use client";

import { useState } from "react";
import { ContactPick } from "@/components/contact-pick";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Icon } from "@/components/icon";
import { Owner } from "@/components/owner";
import { Pick } from "@/components/pick";
import { Input } from "@/components/ui/input";
import { addDays, clock, length } from "@/lib/format";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { Event, EventKind } from "@/lib/types";
import { minutes, moment } from "@/lib/week";
import { EVENTS, keys } from "@/lib/words";
import { useAddEventMutation, useSaveEventMutation } from "@/store/api";

const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];

/** A new event, or the changes to one. `at` is "2026-12-31" or "2026-12-31T10:00". */
export function EventForm({ event: e, contact, deal, at, onDone }: { event?: Event; contact?: string; deal?: string; at?: string; onDone: (e: Event) => void }) {
  const { me, today } = useTeam();
  const [add, adding] = useAddEventMutation();
  const [save, saving] = useSaveEventMutation();
  const { isLoading, error } = e ? saving : adding;
  const [day, time] = (e ? `${e.startsAt.slice(0, 10)}T${clock(e.startsAt)}` : (at ?? addDays(today, 1))).split("T");
  const [d, setD] = useState({
    title: e?.title ?? "",
    kind: e?.kind ?? ("call" as EventKind),
    day,
    time: time ?? "10:00",
    long: e ? minutes(e.endsAt) - minutes(e.startsAt) || 24 * 60 : 30,
    place: e?.place ?? "",
    ownerId: e ? e.ownerId : me.id,
    contactId: e ? (e.contact?.id ?? null) : (contact ?? null),
  });
  const put = (x: Partial<typeof d>) => setD((d) => ({ ...d, ...x }));
  const about = e ? e.contact?.id : contact;
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (ev) => {
        ev.preventDefault();
        const startsAt = moment(d.day, d.time);
        const x = {
          title: d.title,
          kind: d.kind,
          startsAt,
          endsAt: new Date(Date.parse(startsAt) + d.long * 60_000).toISOString(),
          place: d.place,
          ownerId: d.ownerId,
          contactId: d.contactId,
          // The deal belongs to the person. With somebody else it is another meeting.
          dealId: d.contactId && d.contactId === about ? (e ? e.dealId : (deal ?? null)) : null,
        };
        const made = await (e ? save({ id: e.id, ...x }) : add(x)).unwrap().catch(() => null);
        if (made) onDone(made);
      }}
    >
      <Field label="What it is" error={errorOf(error, "title")} className="sm:col-span-2">
        {(p) => <Input {...p} required autoFocus maxLength={80} placeholder="Look at the quote" value={d.title} onChange={(ev) => put({ title: ev.target.value })} />}
      </Field>
      <Field label="Day" error={errorOf(error, "startsAt")}>
        {(p) => <Input {...p} type="date" required value={d.day} onChange={(ev) => put({ day: ev.target.value })} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts">{(p) => <Input {...p} type="time" required step={300} value={d.time} onChange={(ev) => put({ time: ev.target.value })} />}</Field>
        <Field label="Takes" error={errorOf(error, "endsAt")}>
          {(p) => <Pick {...p} className="w-full" value={String(d.long)} onChange={(v) => v && put({ long: Number(v) })} options={[...new Set([...LENGTHS, d.long])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: length(n) }))} />}
        </Field>
      </div>
      <Field label="Kind">
        {(p) => (
          <Pick
            {...p}
            className="w-full"
            value={d.kind}
            onChange={(kind) => kind && put({ kind })}
            options={keys(EVENTS).map((k) => ({
              value: k,
              label: (
                <span className="flex items-center gap-2">
                  <Icon of={EVENTS[k].icon} className="size-4 text-soft" />
                  {EVENTS[k].label}
                </span>
              ),
            }))}
          />
        )}
      </Field>
      <Owner label="For" team="The whole team" everybody value={d.ownerId} onChange={(ownerId) => put({ ownerId })} error={error} />
      <Field label="With">{(p) => <ContactPick {...p} none="Nobody from outside" value={d.contactId} onChange={(contactId) => put({ contactId })} />}</Field>
      <Field label="Where" error={errorOf(error, "place")}>
        {(p) => <Input {...p} maxLength={120} placeholder="Meeting room, or a link" value={d.place} onChange={(ev) => put({ place: ev.target.value })} />}
      </Field>
      <div className="sm:col-span-2">
        <Finish error={error} fields={["title", "startsAt", "endsAt", "place", "ownerId"]} busy={isLoading}>
          {e ? "Save" : "Plan it"}
        </Finish>
        <p className="mt-2 text-[0.8125rem] text-soft">All times are UTC.</p>
      </div>
    </form>
  );
}
