"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { Face, Mark } from "@/components/face";
import { WarmTrack } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Back, ContactRows, DealRows, Facts } from "@/components/lists";
import { Money } from "@/components/num";
import { Card, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/features/timeline";
import { count, short } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";
import type { Account } from "@/lib/types";
import { HEATS, isOpen, TRADES } from "@/lib/words";
import { useAccountQuery } from "@/store/api";
import { DealBox } from "./parts";

function Top({ a, page }: { a: Account; page?: boolean }) {
  const { set } = useAddress();
  const { me, manager } = useTeam();
  const Name = page ? "h1" : "h2";
  return (
    <div className="grid gap-4">
      <header className="flex items-center gap-3.5">
        <Mark name={a.name} className="size-14" />
        <div className="min-w-0">
          <Name className="text-[1.3125rem] leading-tight tracking-[-0.025em]">{a.name}</Name>
          <p className="mt-0.5 text-soft">
            {TRADES[a.trade].label} in {a.city}, {a.country}
          </p>
        </div>
      </header>
      {(manager || a.ownerId === me.id) && (
        <Button variant="outline" className="w-fit" onClick={() => set({ new: "contact", company: a.id }, "push")}>
          <Icon of={Add01Icon} />
          Add a person here
        </Button>
      )}
    </div>
  );
}

function Sums({ a }: { a: Account }) {
  const { person } = useTeam();
  const owner = person(a.ownerId);
  return (
    <section aria-label="In short">
      <dl className="grid grid-cols-2 divide-x rounded-2xl border">
        {[
          ["Bought so far", a.wonCents],
          ["Open now", a.openCents],
        ].map(([name, cents]) => (
          <div key={name} className="px-4 py-3">
            <dt className="text-soft">{name}</dt>
            <dd className="text-xl font-semibold tracking-[-0.03em]">
              <Money cents={Number(cents)} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex items-baseline justify-between">
        <h2 className="text-[0.9375rem]">Warmth</h2>
        <span>
          <b className="text-lg tracking-[-0.02em]">{a.score}</b> <span className="text-[0.8125rem] text-soft">{HEATS[a.heat].label.toLowerCase()}</span>
        </span>
      </div>
      <WarmTrack score={a.score} className="mt-2.5" />
      <Facts
        className="mt-4"
        rows={[
          ["People there", a.size.toLocaleString("en-US")],
          ["Looked after by", <span key="o" className="inline-flex items-center gap-2">{owner && <Face name={owner.name} className="size-5" />}{owner?.name}</span>],
          ["Known since", `${short(a.madeOn)} ${a.madeOn.slice(0, 4)}`],
        ]}
      />
    </section>
  );
}

/** One company beside a list. */
export function CompanyPanel({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useAccountQuery(id);
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} className="h-20" />;
  return (
    <>
      <Top a={data.account} />
      <Sums a={data.account} />
      <section aria-label="People">
        <h2 className="text-[0.9375rem]">People</h2>
        <ContactRows contacts={data.contacts} />
      </section>
      {!!data.deals.length && (
        <section aria-label="Deals">
          <h2 className="text-[0.9375rem]">Deals</h2>
          <DealRows deals={data.deals} />
        </section>
      )}
      <section aria-label="What happened">
        <h2 className="text-[0.9375rem]">What happened</h2>
        <Timeline doings={data.doings} deals first={4} className="mt-2.5" />
      </section>
    </>
  );
}

/** The same company on a page of its own. */
export function Company({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useAccountQuery(id);
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-40" />;
  const { account: a, contacts, deals, doings } = data;
  const [open, over] = [deals.filter((d) => isOpen(d.stage)), deals.filter((d) => !isOpen(d.stage))];
  return (
    <div className="grid gap-5">
      <Back href="/companies">Companies</Back>
      <div className="grid items-start gap-x-8 gap-y-7 @4xl:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="grid gap-6">
          <Top a={a} page />
          <Sums a={a} />
          <section aria-label="People">
            <h2 className="text-[0.9375rem]">
              People <span className="font-normal text-soft">{count(contacts.length, "person", "people")} we know</span>
            </h2>
            <ContactRows contacts={contacts} />
          </section>
        </div>
        <div className="grid min-w-0 gap-4">
          {open.length ? (
            <div className="grid gap-4 @6xl:grid-cols-2">
              {open.map((d) => (
                <DealBox key={d.id} deal={d} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-ink/15 px-4 py-5 text-soft">No deal is open here.</p>
          )}
          {!!over.length && (
            <Card title="Deals before">
              <DealRows deals={over} />
            </Card>
          )}
          <Card title="What happened">
            <Timeline doings={doings} deals first={12} />
          </Card>
        </div>
      </div>
    </div>
  );
}
