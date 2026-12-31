"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Modal } from "@/components/modal";
import { MoneyInput } from "@/components/money";
import { Pick } from "@/components/pick";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { eur } from "@/lib/format";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { DealPage } from "@/lib/types";
import { useChangeDealMutation } from "@/store/api";

function Form({ page: { deal: d, quote }, onDone }: { page: DealPage; onDone: () => void }) {
  const { manager, sellers, person, today } = useTeam();
  const [save, { isLoading, error }] = useChangeDealMutation();
  const [x, setX] = useState({ name: d.name, closesOn: d.closesOn < today ? "" : d.closesOn, cents: d.cents, ownerId: d.ownerId });
  const put = (change: Partial<typeof x>) => setX((x) => ({ ...x, ...change }));
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const change = { ...(x.name !== d.name && { name: x.name }), ...(x.closesOn && x.closesOn !== d.closesOn && { closesOn: x.closesOn }), ...(x.cents !== d.cents && { cents: x.cents }), ...(x.ownerId !== d.ownerId && { ownerId: x.ownerId }) };
        if (!Object.keys(change).length) return onDone();
        const made = await save({ id: d.id, ...change })
          .unwrap()
          .catch(() => null);
        if (!made) return;
        await act({ unwrap: async () => made }, "Saved.");
        onDone();
      }}
    >
      <Field label="What it is about" error={errorOf(error, "name")}>
        {(p) => <Input {...p} required maxLength={80} value={x.name} onChange={(e) => put({ name: e.target.value })} />}
      </Field>
      <Field label="Should close on" error={errorOf(error, "closesOn")} hint={d.late && !x.closesOn ? "The old day is over. Pick a new one." : undefined}>
        {(p) => <Input {...p} type="date" required min={today} value={x.closesOn} onChange={(e) => put({ closesOn: e.target.value })} />}
      </Field>
      <Field label="Worth" error={errorOf(error, "cents")} hint={quote ? "It comes from the quote. Change it there." : undefined}>
        {(p) => (quote ? <p id={p.id} className="py-1.5 font-medium">{eur(d.cents)}</p> : <MoneyInput {...p} value={x.cents} onChange={(cents) => put({ cents })} />)}
      </Field>
      <Field label="Looked after by" error={errorOf(error, "ownerId")}>
        {(p) => (manager ? <Pick {...p} className="w-full" value={x.ownerId} onChange={(ownerId) => ownerId && put({ ownerId })} options={sellers.map((s) => ({ value: s.id, label: s.name }))} /> : <p id={p.id} className="py-1.5">{person(d.ownerId)?.name}</p>)}
      </Field>
      <Finish error={error} fields={["name", "closesOn", "cents", "ownerId"]} busy={isLoading} onBack={onDone}>
        Save
      </Finish>
    </form>
  );
}

export const EditDeal = ({ page, open, onClose }: { page: DealPage; open: boolean; onClose: () => void }) => (
  <Modal title={`Change ${page.deal.name}`} note={page.deal.account} open={open} onClose={onClose}>
    <Form page={page} onDone={onClose} />
  </Modal>
);
