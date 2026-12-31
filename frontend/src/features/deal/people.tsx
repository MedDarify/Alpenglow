"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Pick } from "@/components/pick";
import { Button } from "@/components/ui/button";
import { act } from "@/lib/act";
import type { DealPage, Part, SetPerson } from "@/lib/types";
import { keys, PARTS } from "@/lib/words";
import { useContactsQuery, useSetPeopleMutation } from "@/store/api";

function Form({ page, onDone }: { page: DealPage; onDone: () => void }) {
  const { data: contacts = [] } = useContactsQuery();
  const [save, { isLoading }] = useSetPeopleMutation();
  const [list, setList] = useState<SetPerson[]>(page.people.map((p) => ({ contactId: p.who.id, part: p.part })));
  const here = contacts.filter((c) => c.accountId === page.deal.accountId);
  const others = here.filter((c) => !list.some((p) => p.contactId === c.id));
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act(save({ id: page.deal.id, people: list }), "Saved.")) onDone();
      }}
    >
      <ul className="grid gap-2.5">
        {list.map(({ contactId, part }) => {
          const c = here.find((c) => c.id === contactId);
          const name = c?.name ?? page.people.find((p) => p.who.id === contactId)?.who.name ?? "";
          return (
            <li key={contactId} className="flex items-center gap-3">
              <Face name={name} className="size-9" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">{name}</span>
                <span className="block truncate text-[0.8125rem] text-soft">{c?.job}</span>
              </span>
              <Pick<Part> label={`What ${name} does`} value={part} onChange={(v) => v && setList(list.map((p) => (p.contactId === contactId ? { ...p, part: v } : p)))} options={keys(PARTS).map((k) => ({ value: k, label: PARTS[k] }))} />
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Take ${name} out`} disabled={contactId === page.deal.contactId} title={contactId === page.deal.contactId ? "The one we talk to stays in" : undefined} onClick={() => setList(list.filter((p) => p.contactId !== contactId))}>
                <Icon of={Cancel01Icon} className="size-4" />
              </Button>
            </li>
          );
        })}
      </ul>
      {!!others.length && (
        <Pick
          label="Add somebody"
          className="w-full"
          none="Add somebody who works there"
          value=""
          onChange={(id) => id && setList([...list, { contactId: id, part: "user" }])}
          options={others.map((c) => ({ value: c.id, label: `${c.name}, ${c.job}` }))}
        />
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={isLoading}>
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Who decides, who helps us, who checks, and who will use it. */
export const EditPeople = ({ page, open, onClose }: { page: DealPage; open: boolean; onClose: () => void }) => (
  <Modal title="Who does what" note={`The people of ${page.deal.account} in this deal.`} open={open} onClose={onClose}>
    <Form page={page} onDone={onClose} />
  </Modal>
);
