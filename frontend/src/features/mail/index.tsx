"use client";

import { Mail01Icon, PencilEdit02Icon, RouteIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useState } from "react";
import { Find } from "@/components/find";
import { Icon } from "@/components/icon";
import { Segment } from "@/components/segment";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { useWho, Whose } from "@/components/whose";
import { type Folder, FOLDERS, inFolder, waited } from "@/lib/folders";
import { count } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useOrder } from "@/lib/record";
import { useTeam } from "@/lib/team";
import { keys } from "@/lib/words";
import { useMailQuery } from "@/store/api";
import { MailList } from "./list";
import { Sequences } from "./sequences";
import { MailThread } from "./thread";

const LOOKS = [
  { value: "mail", label: "Mail", icon: <Icon of={Mail01Icon} className="size-4" /> },
  { value: "sequences", label: "Sequences", icon: <Icon of={RouteIcon} className="size-4" /> },
];

function Mails() {
  const { get, set } = useAddress();
  const { today } = useTeam();
  const who = useWho();
  const { data, error, refetch } = useMailQuery({ who });
  const [text, setText] = useState("");
  const folder = keys(FOLDERS).find((f) => f === get("folder")) ?? "inbox";
  const words = text.trim().toLowerCase();
  const all = data ?? [];
  const threads = (words ? all : inFolder(all, folder, today)).filter((t) => !words || [t.who.name, t.who.account, t.subject, t.last].some((x) => x.toLowerCase().includes(words)));
  const picked = get("mail");
  const open = picked ?? threads[0]?.id;
  useOrder("Person", [...new Set(threads.map((t) => `contact.${t.who.id}`))]);
  if (!data) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={7} className="h-16" />;
  return (
    <div className="bleed @container/mail -mb-12 flex min-h-0 px-0! max-lg:-mb-28 border-t lg:h-[calc(100dvh-7.25rem)]">
      <div className={cn("no-bar w-full shrink-0 overflow-y-auto border-r @3xl/mail:block @3xl/mail:w-[19.5rem] @6xl/mail:w-[23rem]", picked && "@max-3xl/mail:hidden")}>
        <div className="sticky top-0 z-10 grid gap-2.5 border-b bg-sheet px-(--pad) py-3">
          <Find label="Find a name or a word" value={text} onChange={setText} />
          <div role="group" aria-label="Folders" className="no-bar -mx-1 flex gap-0.5 overflow-x-auto px-1 py-0.5">
            {keys(FOLDERS).map((f: Folder) => {
              const n = inFolder(all, f, today).length;
              return (
                <button
                  key={f}
                  aria-pressed={!words && f === folder}
                  onClick={() => {
                    setText("");
                    set({ folder: f === "inbox" ? null : f, mail: null });
                  }}
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-medium text-soft outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-tint aria-pressed:text-tint-ink"
                >
                  {FOLDERS[f].label}
                  {n > 0 && <span className="text-xs opacity-75">{n}</span>}
                </button>
              );
            })}
          </div>
        </div>
        {threads.length ? (
          <MailList threads={threads} open={open} onOpen={(id) => set({ mail: id }, picked ? "replace" : "push")} all={!who} />
        ) : (
          <Empty title={words ? "Nothing fits" : FOLDERS[folder].empty[0]}>{words ? `No mail has "${text.trim()}" in it.` : FOLDERS[folder].empty[1]}</Empty>
        )}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col", !picked && "@max-3xl/mail:hidden")}>
        {open ? <MailThread key={open} id={open} chosen={!!picked} onBack={() => set({ mail: null })} /> : <Empty title="No mail is open" className="flex-1" />}
      </div>
    </div>
  );
}

export function MailView() {
  const { get, set } = useAddress();
  const { today } = useTeam();
  const who = useWho();
  const { data } = useMailQuery({ who });
  const look = get("look") === "sequences" ? "sequences" : "mail";
  const inbox = inFolder(data ?? [], "inbox", today);
  const [unread, waiting] = [inbox.filter((t) => t.unread).length, inbox.filter((t) => waited(t, today) > 1).length];
  return (
    <div className="grid gap-5">
      <Head
        title="Mail"
        right={
          <>
            <Segment label="What to look at" items={LOOKS} value={look} onChange={(v) => set({ look: v === "mail" ? null : v, mail: null, folder: null, sequence: null })} />
            {look === "mail" && <Whose />}
            <Button onClick={() => set({ new: look === "mail" ? "mail" : "sequence" }, "push")}>
              <Icon of={look === "mail" ? PencilEdit02Icon : RouteIcon} />
              {look === "mail" ? "Write" : "New sequence"}
            </Button>
          </>
        }
      >
        {look === "sequences" ? "Mails, calls and tasks that go on by themselves until somebody answers." : data ? `${unread ? `${count(unread, "mail is", "mails are")} not read yet` : "You read everything"}${waiting ? `, and ${count(waiting, "customer waits", "customers wait")} for an answer.` : "."}` : "\u00a0"}
      </Head>
      {look === "sequences" ? <Sequences /> : <Mails />}
    </div>
  );
}
