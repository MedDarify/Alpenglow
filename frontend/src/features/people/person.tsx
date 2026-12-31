"use client";

import { useState } from "react";
import { Back, DealRows, ThreadRows } from "@/components/lists";
import { Modal } from "@/components/modal";
import { WarmthOf } from "@/components/heat";
import { Card, Trouble, Wait } from "@/components/state";
import { LogForm, Timeline } from "@/features/timeline";
import { act } from "@/lib/act";
import type { ContactPage } from "@/lib/types";
import { isOpen } from "@/lib/words";
import { useContactQuery, useLogContactMutation } from "@/store/api";
import { ContactForm } from "./form";
import { Before, DealBox, PersonActs, PersonFacts, PersonTop } from "./parts";
import { Weeks } from "./weeks";

function Acts({ page }: { page: ContactPage }) {
  const [editing, edit] = useState(false);
  return (
    <>
      <PersonActs page={page} onEdit={() => edit(true)} />
      <Modal title={`Change ${page.contact.name}`} open={editing} onClose={() => edit(false)} wide>
        <ContactForm contact={page.contact} onDone={() => edit(false)} />
      </Modal>
    </>
  );
}

/** One person beside a list: all that is needed before a talk. */
export function PersonPanel({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useContactQuery(id);
  const [log] = useLogContactMutation();
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} className="h-20" />;
  const open = data.deals.filter((d) => isOpen(d.stage));
  return (
    <>
      <div className="grid gap-4">
        <PersonTop c={data.contact} />
        <Acts page={data} />
      </div>
      <WarmthOf w={data.contact.warmth} />
      {!!open.length && (
        <div className="grid gap-2.5">
          {open.slice(0, 2).map((d) => (
            <DealBox key={d.id} deal={d} />
          ))}
        </div>
      )}
      <Before page={data} />
      {data.mayChange && <LogForm onSave={(x) => act(log({ id, ...x }), "Written down.")} />}
      <section aria-label="What happened">
        <h2 className="text-[0.9375rem]">What happened</h2>
        <Timeline doings={data.doings} deals first={4} className="mt-2.5" />
      </section>
      <PersonFacts page={data} />
    </>
  );
}

const PARTS = [
  { key: "recent", label: "How lately they wrote or talked" },
  { key: "answers", label: "How fast they answer" },
  { key: "talks", label: "Calls and meetings" },
] as const;

/** The same person on a page of their own, with everything that ever happened. */
export function Person({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useContactQuery(id);
  const [log] = useLogContactMutation();
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-40" />;
  const { contact: c, deals, threads } = data;
  const [open, over] = [deals.filter((d) => isOpen(d.stage)), deals.filter((d) => !isOpen(d.stage))];
  return (
    <div className="grid gap-5">
      <Back href="/contacts">People</Back>
      <div className="grid items-start gap-x-8 gap-y-7 @4xl:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="grid gap-6">
          <div className="grid gap-4">
            <PersonTop c={c} page />
            <Acts page={data} />
          </div>
          <div>
            <WarmthOf w={c.warmth} />
            <ul className="mt-3.5 grid gap-2">
              {PARTS.map(({ key, label }) => (
                <li key={key} className="flex items-center gap-3 text-[0.8125rem]">
                  <span className="flex-1 text-soft">{label}</span>
                  <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-groove">
                    <span className="block h-full rounded-full bg-ink/70" style={{ width: `${Math.max(3, c.warmth[key])}%` }} />
                  </span>
                  <span className="w-6 text-right font-medium">{c.warmth[key]}</span>
                </li>
              ))}
            </ul>
          </div>
          <Before page={data} />
          <PersonFacts page={data} />
        </div>
        <div className="grid min-w-0 gap-4">
          <Card title="The last twelve weeks">
            <Weeks weeks={data.weeks} />
          </Card>
          {!!open.length && (
            <div className="grid gap-4 @6xl:grid-cols-2">
              {open.map((d) => (
                <DealBox key={d.id} deal={d} />
              ))}
            </div>
          )}
          <div className="grid items-start gap-4 @6xl:grid-cols-2">
            <Card title="What happened">
              {data.mayChange && <LogForm className="mt-3" onSave={(x) => act(log({ id, ...x }), "Written down.")} />}
              <Timeline doings={data.doings} deals />
            </Card>
            <div className="grid gap-4">
              <Card title="Mail">{threads.length ? <ThreadRows threads={threads} /> : <p className="mt-1 text-soft">Nobody wrote yet.</p>}</Card>
              {!!over.length && (
                <Card title="Deals before">
                  <DealRows deals={over} />
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
