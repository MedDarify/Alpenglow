"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Back, ThreadRows } from "@/components/lists";
import { Card, Trouble, Wait } from "@/components/state";
import { LogForm, Timeline } from "@/features/timeline";
import { act } from "@/lib/act";
import { clock, near } from "@/lib/format";
import { useTeam } from "@/lib/team";
import { EVENTS } from "@/lib/words";
import { useDealQuery, useLogDealMutation } from "@/store/api";
import { AdviceBox, DealFacts, DealTop, PeopleBox, QuoteBox } from "./parts";

/** A deal on a page of its own. */
export function DealView({ id }: { id: string }) {
  const { today } = useTeam();
  const { currentData: data, error, refetch } = useDealQuery(id);
  const [log] = useLogDealMutation();
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-40" />;
  const { next, threads } = data;
  return (
    <div className="grid gap-5">
      <Back href="/pipeline">Deals</Back>
      <div className="grid items-start gap-x-8 gap-y-7 @4xl:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="grid gap-6">
          <DealTop page={data} big />
          <PeopleBox page={data} />
          <DealFacts page={data} />
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="grid items-start gap-4 @6xl:grid-cols-2">
            <AdviceBox page={data} />
            <QuoteBox page={data} />
          </div>
          <div className="grid items-start gap-4 @6xl:grid-cols-[3fr_2fr]">
            <Card title="What happened">
              {data.mayChange && <LogForm className="mt-3" onSave={(x) => act(log({ id, ...x }), "Written down.")} />}
              <Timeline doings={data.doings} first={12} />
            </Card>
            <div className="grid gap-4">
              <Card title="Next meeting">
                {next ? (
                  <Link href={`/calendar?day=${next.startsAt.slice(0, 10)}`} className="mt-2 flex gap-3 rounded-lg outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Icon of={EVENTS[next.kind].icon} className="mt-px text-soft" />
                    <span>
                      <span className="block font-medium">{next.title}</span>
                      <span className="text-soft">
                        {near(next.startsAt.slice(0, 10), today)} at {clock(next.startsAt)}
                      </span>
                    </span>
                  </Link>
                ) : (
                  <p className="mt-1 text-soft">Nothing is planned.</p>
                )}
              </Card>
              <Card title="Mail">{threads.length ? <ThreadRows threads={threads} /> : <p className="mt-1 text-soft">Nobody wrote yet.</p>}</Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
