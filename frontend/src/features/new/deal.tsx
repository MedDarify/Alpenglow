"use client";

import { useState } from "react";
import { ContactPick } from "@/components/contact-pick";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { MoneyInput } from "@/components/money";
import { Owner } from "@/components/owner";
import { Pick } from "@/components/pick";
import { Input } from "@/components/ui/input";
import { addDays } from "@/lib/format";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { NewDeal } from "@/lib/types";
import { keys, SOURCES } from "@/lib/words";
import { useAddDealMutation } from "@/store/api";

export function DealForm({ contact, onDone }: { contact?: string; onDone: (id: string, name: string) => void }) {
  const { me, manager, sellers, today } = useTeam();
  const [add, { isLoading, error }] = useAddDealMutation();
  const [d, setD] = useState<NewDeal>({ name: "", contactId: contact ?? "", ownerId: manager ? sellers[0]?.id : me.id, source: "website", cents: 0, closesOn: addDays(today, 30) });
  const put = (x: Partial<NewDeal>) => setD((d) => ({ ...d, ...x }));
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const made = await add(d)
          .unwrap()
          .catch(() => null);
        if (made) onDone(made.deal.id, `${made.deal.account}, ${made.deal.name}`);
      }}
    >
      <Field label="Who you talk to" error={errorOf(error, "contactId")} className="sm:col-span-2">
        {(p) => <ContactPick {...p} value={d.contactId || null} onChange={(id) => put({ contactId: id ?? "" })} />}
      </Field>
      <Field label="What it is about" error={errorOf(error, "name")} className="sm:col-span-2">
        {(p) => <Input {...p} required maxLength={80} placeholder="Lobby and breakfast room" value={d.name} onChange={(e) => put({ name: e.target.value })} />}
      </Field>
      <Field label="Worth, about" error={errorOf(error, "cents")} hint="A quote makes it exact later.">
        {(p) => <MoneyInput {...p} value={d.cents} onChange={(cents) => put({ cents })} />}
      </Field>
      <Field label="Should close on" error={errorOf(error, "closesOn")}>
        {(p) => <Input {...p} type="date" required min={today} value={d.closesOn} onChange={(e) => put({ closesOn: e.target.value })} />}
      </Field>
      <Field label="How they came">{(p) => <Pick {...p} className="w-full" value={d.source} onChange={(source) => source && put({ source })} options={keys(SOURCES).map((k) => ({ value: k, label: SOURCES[k] }))} />}</Field>
      <Owner value={d.ownerId} onChange={(id) => id && put({ ownerId: id })} error={error} />
      <div className="sm:col-span-2">
        <Finish error={error} fields={["name", "contactId", "ownerId", "cents", "closesOn"]} busy={isLoading} ready={!!d.contactId && d.cents > 0}>
          Add the deal
        </Finish>
      </div>
    </form>
  );
}
