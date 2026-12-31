"use client";

import { useState } from "react";
import { ContactPick } from "@/components/contact-pick";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Pick } from "@/components/pick";
import { Wait } from "@/components/state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorOf } from "@/lib/problem";
import { isOpen } from "@/lib/words";
import { useAddThreadMutation, useContactsQuery, useDealQuery, useDealsQuery } from "@/store/api";

type Start = { contact?: string; deal?: string; subject?: string; text?: string };

function Form({ start, onDone }: { start: Start; onDone: (id: string) => void }) {
  const { data: contacts = [] } = useContactsQuery();
  const { data: deals = [] } = useDealsQuery({});
  const [send, { isLoading, error }] = useAddThreadMutation();
  const [d, setD] = useState({ contactId: start.contact ?? "", dealId: start.deal ?? "", subject: start.subject ?? "", text: start.text ?? "" });
  const put = (x: Partial<typeof d>) => setD((d) => ({ ...d, ...x }));
  const firm = contacts.find((c) => c.id === d.contactId)?.accountId;
  const theirs = deals.filter((x) => x.accountId === firm && (isOpen(x.stage) || x.id === d.dealId));
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const { dealId, ...rest } = d;
        const made = await send({ ...rest, ...(dealId && { dealId }) })
          .unwrap()
          .catch(() => null);
        if (made) onDone(made.thread.id);
      }}
    >
      <Field label="To" error={errorOf(error, "contactId")}>
        {(p) => <ContactPick {...p} value={d.contactId || null} onChange={(id) => put({ contactId: id ?? "", dealId: "" })} />}
      </Field>
      {theirs.length > 0 && <Field label="About">{(p) => <Pick {...p} className="w-full" none="No deal" value={d.dealId} onChange={(dealId) => put({ dealId })} options={theirs.map((x) => ({ value: x.id, label: x.name }))} />}</Field>}
      <Field label="Subject" error={errorOf(error, "subject")}>
        {(p) => <Input {...p} required maxLength={120} value={d.subject} onChange={(e) => put({ subject: e.target.value })} />}
      </Field>
      <Field label="Mail" error={errorOf(error, "text")} hint="Nothing leaves this computer. In the sample, the answer of the customer is made up too.">
        {(p) => <Textarea {...p} required rows={8} maxLength={4000} className="max-h-[40svh]" value={d.text} onChange={(e) => put({ text: e.target.value })} />}
      </Field>
      <Finish error={error} fields={["contactId", "subject", "text"]} busy={isLoading} ready={!!d.contactId}>
        Send
      </Finish>
    </form>
  );
}

/** With a deal that has advice, the first draft of the advice is in it already. */
export function MailForm({ contact, deal, draft, onDone }: { contact?: string; deal?: string; draft?: boolean; onDone: (id: string) => void }) {
  const { currentData: page, error } = useDealQuery(deal ?? "", { skip: !deal || !draft });
  if (deal && draft && !page && !error) return <Wait rows={4} />;
  return <Form start={{ contact, deal, ...(draft && page?.advice.draft && { subject: page.deal.name, text: page.advice.draft }) }} onDone={onDone} />;
}
