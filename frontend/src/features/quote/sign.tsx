"use client";

import { CheckmarkCircle02Icon, Download01Icon, PrinterIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { DayNight } from "@/components/day-night";
import { Face } from "@/components/face";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Icon } from "@/components/icon";
import { Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { count, dayNumber, eur, first, long } from "@/lib/format";
import { useReady } from "@/lib/hooks";
import { errorOf } from "@/lib/problem";
import type { PublicQuote } from "@/lib/types";
import { usePaperQuery, useSignMutation } from "@/store/api";
import { Paper } from "./paper";

const link = "rounded-sm font-medium text-tint-ink underline decoration-main/35 underline-offset-3 outline-none hover:decoration-main focus-visible:ring-3 focus-visible:ring-ring/50";

function Ask({ page: p, token, onSigned }: { page: PublicQuote; token: string; onSigned: (page: PublicQuote) => void }) {
  const [sign, { isLoading, error }] = useSignMutation();
  const [name, setName] = useState("");
  const [sure, setSure] = useState(false);
  const left = dayNumber(p.quote.validUntil) - dayNumber(new Date().toISOString());
  if (left < 0)
    return (
      <div className="border-t pt-5">
        <h2 className="text-lg">This quote is over</h2>
        <p className="mt-1 text-soft">
          It was good until {long(p.quote.validUntil)}. Write to {first(p.seller)} for a new one.
        </p>
      </div>
    );
  return (
    <form
      className="grid gap-4 pt-5 lg:border-t"
      onSubmit={async (e) => {
        e.preventDefault();
        const made = await sign({ token, name })
          .unwrap()
          .catch(() => null);
        if (made) onSigned(made);
      }}
    >
      <div>
        <h2 className="text-lg">Sign it here</h2>
        <p className="mt-1 text-soft">{left > 0 ? `You have ${count(left, "day")} left. Your name is your signature.` : "Today is the last day. Your name is your signature."}</p>
      </div>
      <Field label="Your first and last name" error={errorOf(error, "name")}>
        {(f) => <Input {...f} required maxLength={80} autoComplete="name" placeholder={p.signer} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <label className="flex items-start gap-2.5">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-(--main)" />
        <span>
          I read the quote and its terms, and I may sign for {p.customer}.
        </span>
      </label>
      <Finish error={error} fields={["name"]} busy={isLoading} ready={sure && name.trim().includes(" ")}>
        {isLoading ? "Signing..." : `Sign for ${eur(p.quote.total)}`}
      </Finish>
    </form>
  );
}

function Signed({ page: p }: { page: PublicQuote }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-good-soft p-4">
      <p className="flex items-center gap-2 font-semibold text-good-ink">
        <Icon of={CheckmarkCircle02Icon} />
        {p.quote.signedName} signed on {long(p.quote.signedAt!)}
      </p>
      <p className="mt-1">{p.quote.state === "done" ? `${p.seller} signed too. Everything is agreed.` : `Thank you. ${first(p.seller)} signs next, and then you hear when the work starts.`}</p>
    </motion.div>
  );
}

/** What a customer sees: the quote, who made it, and a place for their name. No account is needed. */
export function SignPage({ token }: { token: string }) {
  const { data, error, refetch } = usePaperQuery(token);
  const [signed, setSigned] = useState<PublicQuote | null>(null);
  const ready = useReady();
  const p = signed ?? data;
  if (!p)
    return (
      <main className="mx-auto grid min-h-svh max-w-md content-center px-5">{error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-32" />}</main>
    );
  const { quote: q } = p;
  return (
    <main className="min-h-svh lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-[auto_1fr] print:block">
      <header className="no-print grid gap-6 border-line bg-sheet px-5 pt-5 pb-6 max-lg:border-b sm:px-7 sm:pt-7 lg:col-start-2 lg:border-l">
        <div className="flex items-center justify-between">
          <b className="text-base tracking-[-0.02em]">{p.company}</b>
          {ready && <DayNight />}
        </div>
        <div>
          <h1 className="text-[1.625rem] leading-[1.15] tracking-[-0.03em]">Hello {first(p.signer)}, this is your quote</h1>
          <p className="mt-2 text-soft">
            {p.customer} in {p.city}. {count(q.lines.length, "line")}, {eur(q.total)} without tax.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Face name={p.seller} className="size-11" />
          <p className="min-w-0 leading-snug">
            <span className="block font-semibold">{p.seller}</span>
            <span className="block text-[0.8125rem] text-soft">{p.title}</span>
            <a href={`mailto:${p.email}`} className={cn(link, "text-[0.8125rem]")}>
              {p.email}
            </a>
          </p>
        </div>
      </header>
      <div className="px-4 py-6 sm:px-8 sm:py-10 lg:col-start-1 lg:row-span-2 lg:row-start-1 print:p-0">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", duration: 0.7, bounce: 0.15 }} className="mx-auto w-full max-w-[52rem] print:max-w-none">
          <Paper company={p.company} customer={p.customer} signer={p.signer} seller={p.seller} quote={q} className="rounded-xl border shadow-[0_24px_60px_-30px_rgb(20_24_36/0.35)] print:border-0" />
        </motion.div>
      </div>
      <div className="no-print border-line bg-sheet px-5 pb-8 max-lg:pt-1 sm:px-7 lg:col-start-2 lg:border-l">
        <div className="grid gap-6 lg:sticky lg:top-6">
          <AnimatePresence mode="wait" initial={false}>
            {q.signedAt ? <Signed key="signed" page={p} /> : q.state === "old" ? <p key="old" className="rounded-2xl bg-amber-soft p-4 text-amber-ink">There is a newer version of this quote. Ask {first(p.seller)} for the new link.</p> : <Ask key="ask" page={p} token={token} onSigned={setSigned} />}
          </AnimatePresence>
          <div className="flex flex-wrap gap-2 border-t pt-5">
            <a href={`/api/sign/${token}/pdf`} className={buttonVariants({ variant: "outline" })}>
              <Icon of={Download01Icon} />
              Download the PDF
            </a>
            <Button variant="outline" onClick={() => print()}>
              <Icon of={PrinterIcon} />
              Print
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
