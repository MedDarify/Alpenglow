"use client";

import { useState } from "react";
import { ContactPick } from "@/components/contact-pick";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Owner } from "@/components/owner";
import { Input } from "@/components/ui/input";
import { addDays } from "@/lib/format";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import { useAddTaskMutation } from "@/store/api";

export function TaskForm({ contact, deal, onDone }: { contact?: string; deal?: string; onDone: () => void }) {
  const { me, today } = useTeam();
  const [add, { isLoading, error }] = useAddTaskMutation();
  const [d, setD] = useState({ text: "", dueOn: addDays(today, 1), ownerId: me.id, contactId: contact ?? null });
  const put = (x: Partial<typeof d>) => setD((d) => ({ ...d, ...x }));
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const { contactId, ...rest } = d;
        const made = await add({ ...rest, ...(contactId && { contactId }), ...(deal && contactId === contact && { dealId: deal }) })
          .unwrap()
          .catch(() => null);
        if (made) onDone();
      }}
    >
      <Field label="What to do" error={errorOf(error, "text")} className="sm:col-span-2">
        {(p) => <Input {...p} required autoFocus maxLength={140} placeholder="Send the drawings" value={d.text} onChange={(e) => put({ text: e.target.value })} />}
      </Field>
      <Field label="Until" error={errorOf(error, "dueOn")}>
        {(p) => <Input {...p} type="date" required value={d.dueOn} onChange={(e) => put({ dueOn: e.target.value })} />}
      </Field>
      <Owner label="Who does it" everybody value={d.ownerId} onChange={(id) => id && put({ ownerId: id })} error={error} />
      <Field label="About somebody" className="sm:col-span-2">
        {(p) => <ContactPick {...p} none="Nobody in particular" value={d.contactId} onChange={(contactId) => put({ contactId })} />}
      </Field>
      <div className="sm:col-span-2">
        <Finish error={error} fields={["text", "dueOn", "ownerId"]} busy={isLoading}>
          Add the task
        </Finish>
      </div>
    </form>
  );
}
