"use client";

import { Add01Icon, Coins01Icon, Delete02Icon, TimeScheduleIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import SpringCheck from "@/components/bits/SpringCheck";
import { Face, Mark } from "@/components/face";
import { Icon } from "@/components/icon";
import { wide } from "@/components/lists";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useWho, Whose } from "@/components/whose";
import { act } from "@/lib/act";
import { addDays, count, near, weekday } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { Open, useOrder } from "@/lib/record";
import { messageOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { Task } from "@/lib/types";
import { mondayOf } from "@/lib/week";
import { useAddTaskMutation, useChangeTaskMutation, useDropTaskMutation, useTasksQuery } from "@/store/api";

type Group = "late" | "today" | "week" | "later" | "done";
const GROUPS: [Group, string][] = [
  ["late", "Late"],
  ["today", "Today"],
  ["week", "This week"],
  ["later", "Later"],
  ["done", "Done in the last two weeks"],
];
export const groupOf = (t: Pick<Task, "doneAt" | "dueOn">, today: string): Group => (t.doneAt ? "done" : t.dueOn < today ? "late" : t.dueOn === today ? "today" : t.dueOn <= addDays(mondayOf(today), 6) ? "week" : "later");

function One({ task: t, all }: { task: Task; all: boolean }) {
  const { me, manager, person, today } = useTeam();
  const ink = useInk();
  const [change] = useChangeTaskMutation();
  const [drop] = useDropTaskMutation();
  const [add] = useAddTaskMutation();
  const mine = manager || t.ownerId === me.id;
  const owner = person(t.ownerId);
  const later = [
    ["Today", today],
    ["Tomorrow", addDays(today, 1)],
    ["Next Monday", addDays(mondayOf(today), 7)],
  ] as const;
  const remove = async () => {
    if (!(await act(drop(t.id)))) return;
    const { text, dueOn, ownerId, who, dealId } = t;
    toast("The task is gone.", { action: { label: "Bring it back", onClick: () => void act(add({ text, dueOn, ownerId, ...(who && { contactId: who.id }), ...(dealId && { dealId }) })) } });
  };
  return (
    <motion.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className={cn(wide, "group")}>
      <SpringCheck checked={!!t.doneAt} disabled={!mine} onChange={(done) => void act(change({ id: t.id, done }))} label="" ariaLabel={t.text} color={ink.soft} fillColor={ink.go} checkColor={ink.onGo} boxSize={18} boxRadius={6} />
      <div className="min-w-0 flex-1 leading-snug">
        <p className={cn("font-medium break-words", t.doneAt && "text-soft line-through")}>{t.text}</p>
        {(t.who || t.deal) && (
          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[0.8125rem] text-soft">
            {t.who && (
              <Open kind="contact" id={t.who.id} className="flex min-w-0 items-center gap-1.5 rounded-md outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
                <Mark name={t.who.account} className="size-4" />
                <span className="truncate">
                  {t.who.name}, {t.who.account}
                </span>
              </Open>
            )}
            {t.dealId && t.deal && (
              <Open kind="deal" id={t.dealId} className="flex items-center gap-1 rounded-md outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 @max-lg:hidden">
                <Icon of={Coins01Icon} className="size-3.5 text-terms" />
                {t.deal.split(", ").slice(1).join(", ") || t.deal}
              </Open>
            )}
          </p>
        )}
      </div>
      {mine && !t.doneAt && (
        <span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100 pointer-coarse:opacity-100">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Another day for ${t.text}`} title="Another day" className="text-soft" />}>
              <Icon of={TimeScheduleIcon} className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Do it on</DropdownMenuLabel>
                {later
                  .filter(([, day]) => day !== t.dueOn)
                  .map(([label, dueOn]) => (
                    <DropdownMenuItem key={label} onClick={() => void act(change({ id: t.id, dueOn }))}>
                      {label}
                      <span className="ml-auto text-soft">{weekday(dueOn)}</span>
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon-sm" aria-label={`Throw away ${t.text}`} title="Throw it away" className="text-soft hover:text-warn-ink max-sm:hidden" onClick={() => void remove()}>
            <Icon of={Delete02Icon} className="size-4" />
          </Button>
        </span>
      )}
      <span className={cn("w-20 shrink-0 text-right whitespace-nowrap", !t.doneAt && t.dueOn < today ? "text-amber-ink" : "text-soft")}>{near(t.doneAt?.slice(0, 10) ?? t.dueOn, today)}</span>
      {all && owner && (
        <span title={owner.name} className="@max-md:hidden">
          <Face name={owner.name} className="block size-6" />
          <span className="sr-only">{owner.name}</span>
        </span>
      )}
    </motion.li>
  );
}

/** A line to write down a task for oneself, without a window. */
function Quick() {
  const { me, today } = useTeam();
  const [add, { isLoading, error, reset }] = useAddTaskMutation();
  const [text, setText] = useState("");
  const [dueOn, setDueOn] = useState(today);
  return (
    <form
      className="bleed flex flex-wrap items-center gap-x-3.5 border-t py-1.5 transition-colors has-[input:focus-visible]:bg-picked"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await add({ text, dueOn, ownerId: me.id })
          .unwrap()
          .catch(() => null);
        if (ok) setText("");
      }}
    >
      <Icon of={Add01Icon} className="text-main" />
      <input aria-label="A new task for you" placeholder="Write down a task for yourself" maxLength={140} required value={text} onChange={(e) => (setText(e.target.value), error && reset())} className="h-9 min-w-0 flex-1 bg-transparent outline-none placeholder:text-soft max-sm:text-base" />
      {text.trim() && (
        <>
          <input type="date" aria-label="Until" required value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="h-8 rounded-md border border-ink/12 bg-sheet px-2 text-[0.8125rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
          <Button type="submit" size="sm" disabled={isLoading}>
            Add
          </Button>
        </>
      )}
      {!!error && (
        <p role="alert" className="w-full pb-1.5 pl-8 text-warn-ink">
          {messageOf(error)}
        </p>
      )}
    </form>
  );
}

export function TasksView() {
  const { set } = useAddress();
  const { today } = useTeam();
  const who = useWho();
  const { data, error, refetch } = useTasksQuery({ who });
  const groups = GROUPS.map(([key, label]) => ({ key, label, tasks: (data ?? []).filter((t) => groupOf(t, today) === key) })).filter((g) => g.tasks.length);
  const n = (key: Group) => groups.find((g) => g.key === key)?.tasks.length ?? 0;
  const left = (data ?? []).filter((t) => !t.doneAt);
  useOrder("Person", [...new Set(left.flatMap((t) => (t.who ? [`contact.${t.who.id}`] : [])))]);
  return (
    <div className="grid grid-cols-1 gap-5">
      <Head
        title="Tasks"
        right={
          <>
            <Whose />
            <Button onClick={() => set({ new: "task" }, "push")}>
              <Icon of={Add01Icon} />
              Add a task
            </Button>
          </>
        }
      >
        {data ? (left.length ? `${count(n("today"), "task is", "tasks are")} for today${n("late") ? `, and ${n("late")} ${n("late") === 1 ? "is" : "are"} late` : ""}.` : "Everything is done.") : "\u00a0"}
      </Head>
      {!data ? (
        error ? (
          <Trouble error={error} again={refetch} />
        ) : (
          <Wait rows={8} />
        )
      ) : (
        <div>
          <Quick />
          {groups.map(({ key, label, tasks }) => (
            <section key={key} aria-label={label} className="mt-7 first-of-type:mt-6">
              <h2 className={cn("mb-2 flex items-baseline gap-2 text-[0.9375rem]", key === "late" && "text-amber-ink")}>
                {label} <span className="font-normal text-soft">{tasks.length}</span>
              </h2>
              <ul>
                <AnimatePresence initial={false}>
                  {tasks.map((t) => (
                    <One key={t.id} task={t} all={!who} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {!groups.length && <Empty title="There is nothing to do">Write down the first task above.</Empty>}
        </div>
      )}
    </div>
  );
}
