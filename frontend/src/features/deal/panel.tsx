"use client";

import { Trouble, Wait } from "@/components/state";
import { LogForm, Timeline } from "@/features/timeline";
import { act } from "@/lib/act";
import { useDealQuery, useLogDealMutation } from "@/store/api";
import { AdviceBox, DealFacts, DealTop, PeopleBox, QuoteBox } from "./parts";

/** One deal beside a list. */
export function DealPanel({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useDealQuery(id);
  const [log] = useLogDealMutation();
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} className="h-20" />;
  return (
    <>
      <DealTop page={data} />
      <AdviceBox page={data} />
      <QuoteBox page={data} />
      <PeopleBox page={data} />
      {data.mayChange && <LogForm onSave={(x) => act(log({ id, ...x }), "Written down.")} />}
      <section aria-label="What happened">
        <h2 className="text-[0.9375rem]">What happened</h2>
        <Timeline doings={data.doings} first={4} className="mt-2.5" />
      </section>
      <DealFacts page={data} />
    </>
  );
}
