"use client";

import { ArrowLeft01Icon, Coins01Icon, MailOpen01Icon, MoonIcon, PackageIcon, PackageOpenIcon, SentIcon, StarIcon, Sun03Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Face, NoFace } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { act } from "@/lib/act";
import { addDays, clock, dayNumber, first, near, weekday } from "@/lib/format";
import { Open } from "@/lib/record";
import { useTeam } from "@/lib/team";
import type { ThreadPage } from "@/lib/types";
import { useChangeThreadMutation, useReplyMutation, useThreadQuery } from "@/store/api";

/** Tomorrow, the Monday after this week, and in two weeks. */
function naps(today: string) {
  const monday = addDays(today, 7 - ((dayNumber(today) + 3) % 7));
  const all = [
    ["Tomorrow", addDays(today, 1)],
    ["Next Monday", monday],
    ["In two weeks", addDays(today, 14)],
  ] as const;
  return all.filter(([, day], i) => all.findIndex(([, d]) => d === day) === i);
}

function Tools({ page: { thread: t }, onGone }: { page: ThreadPage; onGone: () => void }) {
  const { today } = useTeam();
  const [change, { isLoading }] = useChangeThreadMutation();
  const asleep = !!t.sleepsOn && t.sleepsOn > today;
  const put = async (x: Parameters<typeof change>[0], done?: string, gone?: boolean) => {
    if ((await act(change(x), done)) && gone) onGone();
  };
  return (
    <div className="flex shrink-0 items-center">
      <Button variant="ghost" size="icon-sm" aria-pressed={t.starred} aria-label={t.starred ? "Take the star away" : "Give it a star"} title="Star" disabled={isLoading} onClick={() => void put({ id: t.id, starred: !t.starred })} className={t.starred ? "text-amber [&_path]:fill-current" : "text-soft"}>
        <Icon of={StarIcon} />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Mark as not read" title="Mark as not read" disabled={isLoading} onClick={() => void put({ id: t.id, unread: true }, undefined, true)} className="text-soft">
        <Icon of={MailOpen01Icon} />
      </Button>
      {asleep ? (
        <Button variant="ghost" size="icon-sm" aria-label="Wake it up" title="Wake it up" disabled={isLoading} onClick={() => void put({ id: t.id, sleepsOn: today }, "It is back.", true)} className="text-soft">
          <Icon of={Sun03Icon} />
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Put it to sleep" title="Put it to sleep" className="text-soft" />}>
            <Icon of={MoonIcon} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Bring it back</DropdownMenuLabel>
              {naps(today).map(([label, day]) => (
                <DropdownMenuItem key={label} onClick={() => void put({ id: t.id, sleepsOn: day }, `It sleeps until ${weekday(day)}.`, true)}>
                  {label}
                  <span className="ml-auto text-soft">{weekday(day)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button variant="ghost" size="icon-sm" aria-label={t.archived ? "Back to the inbox" : "Put it in the archive"} title={t.archived ? "Back to the inbox" : "Archive"} disabled={isLoading} onClick={() => void put({ id: t.id, archived: !t.archived }, t.archived ? "It is in the inbox again." : "It is in the archive.", true)} className="text-soft">
        <Icon of={t.archived ? PackageOpenIcon : PackageIcon} />
      </Button>
    </div>
  );
}

function Reply({ page: { thread: t } }: { page: ThreadPage }) {
  const [text, setText] = useState("");
  const [send, { isLoading }] = useReplyMutation();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className="rounded-xl border border-ink/12 bg-sheet p-2 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim() && !isLoading && (await act(send({ id: t.id, text })))) setText("");
      }}
    >
      <textarea
        aria-label={`Answer ${t.who.name}`}
        placeholder={`Answer ${first(t.who.name)}`}
        maxLength={4000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.current?.requestSubmit();
        }}
        className="field-sizing-content max-h-72 min-h-20 w-full resize-none bg-transparent px-2 py-1.5 outline-none placeholder:text-soft max-sm:text-base"
      />
      <div className="flex items-center justify-between gap-3 pl-2">
        <span className="text-[0.8125rem] text-soft">This mail stays on this computer.</span>
        <Button type="submit" size="sm" title="Send, or press ⌘ and Enter" disabled={isLoading || !text.trim()}>
          <Icon of={SentIcon} />
          Send
        </Button>
      </div>
    </form>
  );
}

/** One conversation, the oldest mail first, with the answer at the end. */
export function MailThread({ id, chosen, onBack }: { id: string; chosen: boolean; onBack: () => void }) {
  const { person, me, today } = useTeam();
  const { currentData: data, error, refetch } = useThreadQuery(id);
  const [change] = useChangeThreadMutation();
  const end = useRef<HTMLDivElement>(null);
  const unread = data?.thread.unread && data.mayChange;
  const last = data?.mails.at(-1)?.id;

  // It counts as read when somebody picked it, not when it was only the first of the list.
  const seen = useRef<string>(undefined);
  useEffect(() => {
    if (!chosen || !unread || seen.current === last) return;
    seen.current = last;
    void change({ id, unread: false });
  }, [chosen, unread, last, id, change]);
  // The newest mail is what one came for.
  useEffect(() => {
    const box = end.current?.closest("[data-mails]");
    if (box && last) box.scrollTop = box.scrollHeight;
  }, [last]);

  if (!data) return <div className="p-(--pad)">{error ? <Trouble error={error} again={refetch} /> : <Wait rows={3} className="h-24" />}</div>;
  const { thread: t, mails, warmth, mayChange } = data;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-b px-(--pad) py-3.5">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon-sm" aria-label="Back to the list" onClick={onBack} className="-ml-2 @3xl:hidden">
            <Icon of={ArrowLeft01Icon} />
          </Button>
          <h2 className="min-w-0 flex-1 pt-1 text-lg leading-snug">{t.subject}</h2>
          {mayChange && <Tools page={data} onGone={onBack} />}
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-soft">
          <Open kind="contact" id={t.who.id} className="flex items-center gap-2 rounded-md outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
            <Face name={t.who.name} className="size-5" />
            <span className="font-medium text-ink">{t.who.name}</span>
            {t.who.account}
            <HeatDot score={warmth} />
          </Open>
          {t.dealId && (
            <Open kind="deal" id={t.dealId} className="flex items-center gap-1.5 rounded-md outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
              <Icon of={Coins01Icon} className="size-4 text-terms" />
              {t.deal?.split(", ").slice(1).join(", ") || t.deal}
            </Open>
          )}
        </p>
      </header>
      <div data-mails className="no-bar min-h-0 flex-1 overflow-y-auto px-(--pad)">
        <ol className="grid">
          <AnimatePresence initial={false}>
            {mails.map((m) => {
              const by = person(m.personId);
              const name = m.personId ? (by?.name ?? "Somebody") : t.who.name;
              return (
                <motion.li key={m.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: "easeOut" }} className="flex gap-3 border-b py-4 last:border-0">
                  {m.personId && !by ? <NoFace className="size-8" /> : <Face name={name} className="size-8" />}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <b>{m.personId === me.id ? "You" : name}</b>
                      <span className="text-[0.8125rem] text-soft">
                        {near(m.at.slice(0, 10), today)} at {clock(m.at)}
                      </span>
                    </p>
                    <p className={cn("mt-1 max-w-[68ch] leading-[1.55] break-words whitespace-pre-line")}>{m.text}</p>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
        <div ref={end} />
      </div>
      <div className="px-(--pad) pt-2 pb-4">{mayChange ? <Reply key={t.id} page={data} /> : <p className="rounded-xl bg-well px-4 py-3 text-soft">{person(t.ownerId)?.name ?? "Somebody else"} looks after this customer, so the answer comes from them.</p>}</div>
    </div>
  );
}
