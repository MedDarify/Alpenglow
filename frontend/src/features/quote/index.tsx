"use client";

import { ChampionIcon, CheckmarkCircle02Icon, Copy01Icon, Download01Icon, File02Icon, LinkSquare02Icon, SentIcon, TimeScheduleIcon, UndoIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ClickSpark from "@/components/bits/ClickSpark";
import HoldButton from "@/components/bits/HoldButton";
import ScrubField from "@/components/bits/ScrubField";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Icon } from "@/components/icon";
import { Back } from "@/components/lists";
import { Modal } from "@/components/modal";
import { Money } from "@/components/num";
import { Rise } from "@/components/rise";
import { Card, Chip, Head, Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { act } from "@/lib/act";
import { clock, eur, first, near, times } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { errorOf } from "@/lib/problem";
import { Open } from "@/lib/record";
import { exact, net } from "@/lib/sum";
import { useTeam } from "@/lib/team";
import type { Quote, QuotePage, SaveQuote } from "@/lib/types";
import { isOpen, QUOTES } from "@/lib/words";
import { useAddQuoteMutation, useQuoteQuery, useQuoteStepMutation, useSaveQuoteMutation } from "@/store/api";
import { Lines, type Row, rowOf } from "./lines";
import { Paper } from "./paper";

/** A rep gives this much alone. The server has the last word. */
const ALONE = 1000;
const MOST = 3000;

type Draft = { rows: Row[]; discountBp: number; terms: string; validUntil: string };
const draftOf = (q: Quote): Draft => ({ rows: q.lines.map(rowOf), discountBp: q.discountBp, terms: q.terms, validUntil: q.validUntil });
const plain = (d: Draft): SaveQuote => ({ lines: d.rows.map(({ name, detail, qty, cents }) => ({ name, detail, qty, cents })), discountBp: d.discountBp, terms: d.terms, validUntil: d.validUntil });
const same = (d: Draft, q: Quote) => JSON.stringify(plain(d)) === JSON.stringify({ lines: q.lines.map(({ name, detail, qty, cents }) => ({ name, detail, qty, cents })), discountBp: q.discountBp, terms: q.terms, validUntil: q.validUntil });

/** The way of a quote, from the first word to two signatures. */
function Way({ quote: q }: { quote: Quote }) {
  const steps = [
    ["Written", true],
    ["Sent", !!q.sentAt],
    ["Opened", q.seen > 0 || !!q.signedAt],
    ["Signed", !!q.signedAt],
    ["Final", q.state === "done"],
  ] as const;
  const now = steps.findLastIndex(([, on]) => on);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="The way of this quote">
      {steps.map(([label, on], i) => (
        <li key={label} aria-current={i === now ? "step" : undefined} className="min-w-0">
          <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-groove">
            <motion.span className={cn("block h-full rounded-full", q.state === "done" ? "bg-good" : "bg-main")} initial={false} animate={{ width: on ? "100%" : "0%" }} transition={{ duration: 0.5, ease: "easeOut" }} />
          </span>
          <span className={cn("mt-1.5 block truncate text-xs", i === now ? "font-semibold" : "text-soft")}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

function NewVersion({ deal, open, onClose }: { deal: string; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [add, { isLoading, error }] = useAddQuoteMutation();
  const [note, setNote] = useState("");
  return (
    <Modal title="Make a new version" note="It starts with the same lines. The link of the old one stops working for a signature." open={open} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const made = await add({ deal, note })
            .unwrap()
            .catch(() => null);
          if (made) router.push(`/quotes/${made.quote.id}`);
        }}
      >
        <Field label="What will be new in it?" error={errorOf(error, "note")} hint="Only your team reads this.">
          {(p) => <Input {...p} autoFocus maxLength={140} placeholder="Two bar towers less" value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <Finish error={error} fields={["note"]} busy={isLoading} onBack={onClose}>
          Make it
        </Finish>
      </form>
    </Modal>
  );
}

/** Where the quote is now, and the one thing to do about it. */
function Now({ page, discountBp, busy, onSend, onStep }: { page: QuotePage; discountBp: number; busy: boolean; onSend: () => void; onStep: (step: "send" | "back" | "countersign", done: string) => void }) {
  const { quote: q, deal, signer, versions, mayChange } = page;
  const { manager, person, today, people } = useTeam();
  const ink = useInk();
  const [renewing, renew] = useState(false);
  const to = first(signer);
  const boss = people.find((p) => p.role === "manager")?.name ?? "the manager";
  const asks = q.state === "draft" && discountBp > ALONE && !manager;
  const link = q.token ? `${location.origin}/sign/${q.token}` : "";
  const box = (icon: IconSvgElement, title: string, text: React.ReactNode, children?: React.ReactNode, look = "bg-tint") => (
    <section aria-label="Where it is" className={cn("grid gap-4 rounded-2xl p-4 sm:p-5", look)}>
      <div className="flex gap-3">
        <Icon of={icon} className="mt-px size-5 text-main" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.9375rem]">{title}</h2>
          <p className="mt-0.5">{text}</p>
          {children && mayChange && <div className="mt-3.5 flex flex-wrap items-center gap-2">{children}</div>}
        </div>
      </div>
      {q.state !== "old" && <Way quote={q} />}
      <NewVersion deal={deal.id} open={renewing} onClose={() => renew(false)} />
    </section>
  );
  const again = isOpen(deal.stage) && (
    <Button variant="outline" onClick={() => renew(true)}>
      New version
    </Button>
  );

  switch (q.state) {
    case "draft":
      return asks
        ? box(
            TimeScheduleIcon,
            `${exact(discountBp)} off needs a yes`,
            `You can give up to ${exact(ALONE)} alone. ${boss} looks at it first, and it goes out when the answer is yes.`,
            <Button disabled={busy} onClick={onSend}>
              <Icon of={SentIcon} />
              Ask {first(boss)}
            </Button>,
          )
        : box(
            File02Icon,
            mayChange ? "Ready to send?" : "This is still a draft",
            mayChange ? `${to} gets a page to read and sign, without an account. After that the lines are fixed.` : "It can still change.",
            <Button disabled={busy} onClick={onSend}>
              <Icon of={SentIcon} />
              Send it to {to}
            </Button>,
          );
    case "waiting":
      return manager
        ? box(
            TimeScheduleIcon,
            `${first(person(deal.ownerId)?.name ?? "Somebody")} asks for ${exact(q.discountBp)} off`,
            `That is ${eur(q.discount)} less, and leaves ${eur(q.total)}.`,
            <>
              <Button disabled={busy} onClick={() => onStep("send", `Allowed. The quote is out to ${to}.`)}>
                Allow it and send
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => onStep("back", "It is a draft again.")}>
                Give it back
              </Button>
            </>,
          )
        : box(
            TimeScheduleIcon,
            `It waits for ${boss}`,
            `${exact(q.discountBp)} off is more than you can give alone.`,
            <Button variant="outline" disabled={busy} onClick={() => onStep("back", "It is a draft again.")}>
              <Icon of={UndoIcon} />
              Take it back and change it
            </Button>,
          );
    case "sent":
      return box(
        SentIcon,
        q.seen ? `${to} opened it ${times(q.seen)}` : `${to} did not open it yet`,
        q.seen ? `The last time was ${near(q.seenAt!.slice(0, 10), today)} at ${clock(q.seenAt!)}. It is good until ${near(q.validUntil, today)}.` : `Alpenglow sends no mail from this computer, so copy the link and give it to ${to}.`,
        <>
          <Button
            onClick={() =>
              void navigator.clipboard.writeText(link).then(
                () => toast.success("The link is copied."),
                () => toast.error("The browser did not allow it. Open the page and copy its address."),
              )
            }
          >
            <Icon of={Copy01Icon} />
            Copy the link
          </Button>
          <a href={link} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>
            <Icon of={LinkSquare02Icon} />
            See what {to} sees
          </a>
          {again}
        </>,
      );
    case "signed":
      return box(
        ChampionIcon,
        `${q.signedName} signed ${near(q.signedAt!.slice(0, 10), today)}`,
        `Your signature makes it final. The deal is won then, and ${eur(q.total)} is booked.`,
        <ClickSpark sparkColor={[ink.main, ink.glow, ink.amber]} sparkCount={14} sparkRadius={46} sparkSize={13} className="w-auto!">
          <HoldButton
            size="sm"
            radius={10}
            backgroundColor={ink.go}
            textColor={ink.onGo}
            fillColor={ink.good}
            fillTextColor={ink.dark ? "#06281b" : "#ffffff"}
            holdTime={1000}
            disabled={busy}
            icon={<Icon of={ChampionIcon} className="size-4" />}
            doneIcon={<Icon of={ChampionIcon} className="size-4" />}
            doneLabel="Signed"
            onHold={() => onStep("countersign", `${deal.account} is won. ${eur(q.total)} is booked.`)}
          >
            Hold to sign too
          </HoldButton>
        </ClickSpark>,
      );
    case "done":
      return box(CheckmarkCircle02Icon, "Both sides signed", `${q.signedName} signed ${near(q.signedAt!.slice(0, 10), today)}. ${eur(q.total)} is booked.`, undefined, "bg-good-soft");
    case "old":
      return box(
        File02Icon,
        "A newer version took its place",
        <>
          Nobody can sign this one any more.{" "}
          <Link href={`/quotes/${versions[0].id}`} className="rounded-sm font-medium text-tint-ink underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Go to version {versions[0].version}
          </Link>
        </>,
        undefined,
        "bg-well",
      );
  }
}

function Versions({ page: { quote, versions } }: { page: QuotePage }) {
  const { today } = useTeam();
  return (
    <Card title="Versions">
      <ol className="-mb-1.5 mt-2 grid">
        {versions.map((v, i) => {
          const before = versions[i + 1];
          const by = before ? v.total - before.total : 0;
          return (
            <li key={v.id}>
              <Link href={`/quotes/${v.id}`} aria-current={v.id === quote.id ? "page" : undefined} className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2 outline-none hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-picked">
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex items-center gap-2 font-medium">
                    Version {v.version}
                    <Chip className={cn("h-5 px-1.5 text-xs", QUOTES[v.state].chip)}>{QUOTES[v.state].short}</Chip>
                  </span>
                  <span className="mt-1 block text-[0.8125rem] text-soft">
                    {near(v.madeAt.slice(0, 10), today)}
                    {v.note && `, ${v.note.charAt(0).toLowerCase()}${v.note.slice(1)}`}
                  </span>
                </span>
                <span className="text-right leading-tight">
                  <b>{eur(v.total)}</b>
                  {by !== 0 && (
                    <span className="mt-1 block text-[0.8125rem] text-soft">
                      {eur(Math.abs(by))} {by > 0 ? "more" : "less"}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Editor({ draft: d, error, put }: { draft: Draft; error: unknown; put: (change: Partial<Draft>) => void }) {
  const { today, manager } = useTeam();
  const ink = useInk();
  const { full, off, total } = net(d.rows, d.discountBp);
  const wrong = errorOf(error, "lines");
  return (
    <div className="grid gap-6">
      <section aria-label="What they get" className="min-w-0">
        <h2 className="mb-3 text-[0.9375rem]">What they get</h2>
        <Lines rows={d.rows} onChange={(rows) => put({ rows })} />
        {wrong && (
          <p role="alert" className="mt-3 text-warn-ink">
            {wrong}
          </p>
        )}
      </section>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t pt-5">
        <div>
          <ScrubField label="Discount" suffix="%" size="lg" min={0} max={MOST / 100} step={0.5} value={d.discountBp / 100} onChange={(v) => put({ discountBp: Math.round(v * 100) })} accent={ink.main} chipColor={ink.well} />
          <p className="mt-2 text-[0.8125rem] text-soft">{errorOf(error, "discountBp") ?? (manager ? `Drag it or type, up to ${exact(MOST)}.` : `Drag it or type. More than ${exact(ALONE)} needs a yes from the manager.`)}</p>
        </div>
        <p className="ml-auto text-right" aria-live="polite">
          {off > 0 && (
            <span className="block text-soft">
              {eur(full)} less {eur(off)}
            </span>
          )}
          <Money exact cents={total} className="text-[1.875rem] leading-none font-semibold tracking-[-0.045em]" />
        </p>
      </div>
      <div className="grid gap-4 border-t pt-5 @2xl:grid-cols-[12rem_minmax(0,1fr)]">
        <Field label="Valid until" error={errorOf(error, "validUntil")}>
          {(p) => <Input {...p} type="date" min={today} value={d.validUntil} onChange={(e) => put({ validUntil: e.target.value })} />}
        </Field>
        <Field label="Terms" error={errorOf(error, "terms")}>
          {(p) => <Textarea {...p} rows={3} maxLength={600} value={d.terms} onChange={(e) => put({ terms: e.target.value })} />}
        </Field>
      </div>
    </div>
  );
}

function One({ page }: { page: QuotePage }) {
  const { quote: q, deal, signer, mayChange } = page;
  const { company, person, today } = useTeam();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [save, saving] = useSaveQuoteMutation();
  const [step, stepping] = useQuoteStepMutation();
  const saved = useMemo(() => draftOf(q), [q]);
  const now = draft ?? saved;
  const changed = !!draft && !same(draft, q);
  const editing = mayChange && q.state === "draft";
  const seller = person(deal.ownerId)?.name ?? company;

  useEffect(() => {
    if (!changed) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [changed]);

  const keep = async () => {
    if (!changed) return true;
    const ok = await act(save({ id: q.id, ...plain(now) }));
    if (ok) setDraft(null);
    return ok;
  };
  const go = (to: "send" | "back" | "countersign", done: string) => act(step({ id: q.id, step: to }), done);

  const paper = <Paper company={company} customer={deal.account} signer={signer} seller={seller} number={`${deal.number}-${q.version}`} quote={{ ...q, ...plain(now) }} className="rounded-xl border shadow-card" />;

  return (
    <div className="grid gap-5">
      <Back href="/pipeline">Deals</Back>
      <Head
        title={`Quote for ${deal.account}`}
        right={
          <a href={`/api/quotes/${q.id}/pdf`} title={changed ? "The PDF has what was saved last" : undefined} className={buttonVariants({ variant: "outline" })}>
            <Icon of={Download01Icon} />
            PDF
          </a>
        }
      >
        <Open kind="deal" id={deal.id} className="rounded-sm underline decoration-ink/25 underline-offset-3 outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
          {deal.name}
        </Open>
        , version {q.version}, made {near(q.madeAt.slice(0, 10), today)}
      </Head>
      <div className={cn("grid items-start gap-x-8 gap-y-6", editing ? "@4xl:grid-cols-[minmax(0,1fr)_25rem]" : "@4xl:grid-cols-[minmax(0,1fr)_22rem]")}>
        <div className="grid min-w-0 gap-6">
          <Now page={page} discountBp={now.discountBp} busy={stepping.isLoading || saving.isLoading} onStep={(s, done) => void go(s, done)} onSend={async () => (await keep()) && void go("send", "Done.")} />
          {editing ? <Editor draft={now} error={saving.error} put={(change) => setDraft({ ...now, ...change })} /> : <div className="mx-auto w-full max-w-[46rem]">{paper}</div>}
        </div>
        <div className="grid gap-6">
          {editing && (
            <section aria-label="How it will look">
              <h2 className="mb-3 text-[0.9375rem]">How it will look</h2>
              {paper}
            </section>
          )}
          <Versions page={page} />
        </div>
      </div>
      <Rise show={editing && changed} label="The quote is changed">
        <span className="px-2.5 font-medium">Not saved yet</span>
        <Button size="sm" variant="ghost" className="text-white hover:bg-white/12 hover:text-white" onClick={() => setDraft(null)}>
          Undo
        </Button>
        <Button size="sm" className="bg-white text-[#141824] hover:bg-white/85" disabled={saving.isLoading} onClick={async () => (await keep()) && toast.success("Saved.")}>
          Save
        </Button>
      </Rise>
    </div>
  );
}

export function QuoteView({ id }: { id: string }) {
  const { currentData: data, error, refetch } = useQuoteQuery(id);
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-40" />;
  return <One key={id} page={data} />;
}
