"use client";

import {
  Add01Icon,
  Analytics01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  ComputerIcon,
  Logout03Icon,
  Mail01Icon,
  MoreHorizontalIcon,
  OfficeIcon,
  Refresh01Icon,
  Search01Icon,
  SunriseIcon,
  Tick02Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Bell } from "@/components/bell";
import { DayNight } from "@/components/day-night";
import { Face, Mark } from "@/components/face";
import { HeatDot } from "@/components/heat";
import { Icon } from "@/components/icon";
import { Logo, Peak } from "@/components/logo";
import { Panel } from "@/components/panel";
import { SearchBox } from "@/components/search";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NewThings } from "@/features/new";
import { act, openNew } from "@/lib/act";
import { useAddress } from "@/lib/link";
import { messageOf, statusOf } from "@/lib/problem";
import { Open, RecordProvider, useRecord } from "@/lib/record";
import { TeamContext, teamOf, useTeam } from "@/lib/team";
import { isOpen } from "@/lib/words";
import { useStoreDispatch } from "@/store";
import { listen, useContactsQuery, useDealsQuery, useLeaveMutation, useMailQuery, useStartAgainMutation, useStartQuery, useTasksQuery } from "@/store/api";

const VIEWS = [
  { href: "/", label: "Today", icon: SunriseIcon, hue: "#f0523d", paths: [] as string[] },
  { href: "/contacts", label: "People", icon: UserMultiple02Icon, hue: "#2f86ff", paths: ["/contacts"] },
  { href: "/pipeline", label: "Deals", icon: Coins01Icon, hue: "#f59e0b", paths: ["/pipeline", "/deals", "/quotes"] },
  { href: "/inbox", label: "Mail", icon: Mail01Icon, hue: "#e5397f", paths: ["/inbox"] },
  { href: "/companies", label: "Companies", icon: OfficeIcon, hue: "#8b5cf6", paths: ["/companies"] },
  { href: "/calendar", label: "Calendar", icon: Calendar03Icon, hue: "#12a36f", paths: ["/calendar"] },
  { href: "/tasks", label: "Tasks", icon: CheckmarkCircle02Icon, hue: "#0b8fa8", paths: ["/tasks"] },
  { href: "/reports", label: "Reports", icon: Analytics01Icon, hue: "#5b6cf9", paths: ["/reports"] },
];
const LOW = 4; // so many of them stand in the bar of a phone, the others behind "More"

const NEW = [
  { what: "deal", label: "Deal", icon: Coins01Icon, hue: "#f59e0b" },
  { what: "contact", label: "Person", icon: UserMultiple02Icon, hue: "#2f86ff" },
  { what: "mail", label: "Mail", icon: Mail01Icon, hue: "#e5397f" },
  { what: "event", label: "Event", icon: Calendar03Icon, hue: "#12a36f" },
  { what: "task", label: "Task", icon: CheckmarkCircle02Icon, hue: "#0b8fa8" },
];

/** What waits behind a link: open deals, mails nobody read yet, and tasks that are due. */
function useWaiting(): Record<string, { n: number; what: string }> {
  const { me, mine, today } = useTeam();
  const { data: deals } = useDealsQuery({ who: mine });
  const { data: mail } = useMailQuery({ who: mine });
  const { data: tasks } = useTasksQuery({ who: me.id });
  return {
    "/pipeline": { n: deals?.filter((d) => isOpen(d.stage)).length ?? 0, what: "open" },
    "/inbox": { n: mail?.filter((t) => t.unread && !t.archived && !t.sleepsOn).length ?? 0, what: "not read" },
    "/tasks": { n: tasks?.filter((t) => !t.doneAt && t.dueOn <= today).length ?? 0, what: "due" },
  };
}

function Views({ at }: { at: number }) {
  const waiting = useWaiting();
  return (
    <nav aria-label="Views" className="grid gap-0.5">
      {VIEWS.map(({ href, label, icon, hue }, n) => (
        <Link key={href} href={href} aria-current={n === at ? "page" : undefined} className="relative isolate flex h-9 items-center gap-2.5 rounded-lg px-2.5 font-medium outline-none hover:bg-groove/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:hover:bg-transparent">
          {n === at && <motion.span layoutId="at" layoutDependency={at} className="absolute inset-0 -z-10 bg-sheet shadow-[0_0_0_1px_var(--line),0_1px_2px_rgb(20_24_36/0.05)]" style={{ borderRadius: 10 }} transition={{ type: "spring", duration: 0.4, bounce: 0.12 }} />}
          <span className="flex" style={{ color: hue }}>
            <Icon of={icon} />
          </span>
          {label}
          {!!waiting[href]?.n && (
            <span className="ml-auto text-xs font-semibold text-soft">
              {waiting[href].n}
              <span className="sr-only"> {waiting[href].what}</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Customers this person follows, one for every company. */
function CloseToYou() {
  const { data } = useContactsQuery();
  const close = (data ?? []).filter((c, i, all) => c.following && all.findIndex((x) => x.following && x.accountId === c.accountId) === i);
  if (!close.length) return null;
  return (
    <section aria-label="Close to you" className="mt-5">
      <h2 className="px-2.5 pb-1.5 text-[0.8125rem] font-semibold tracking-normal text-soft">Close to you</h2>
      <ul className="grid gap-0.5">
        {close.slice(0, 7).map((c) => (
          <li key={c.id}>
            <Open kind="contact" id={c.id} title={`${c.name}, ${c.account}`} className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 font-medium outline-none hover:bg-groove/50 focus-visible:ring-3 focus-visible:ring-ring/50">
              <Mark name={c.account} className="size-[1.375rem]" />
              <span className="min-w-0 flex-1 truncate">{c.account}</span>
              <HeatDot score={c.warmth.score} />
            </Open>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Side({ at, onSearch }: { at: number; onSearch: () => void }) {
  return (
    <aside className="no-print no-bar sticky top-0 flex h-dvh flex-col overflow-y-auto px-3 pt-3.5 pb-3 max-lg:hidden">
      <div className="mb-3 flex items-center">
        <Link href="/" aria-label="Alpenglow, to today" className="mr-auto ml-1.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
        <DayNight />
        <Bell />
      </div>
      <button onClick={onSearch} className="mb-3 flex h-9 shrink-0 items-center gap-2.5 rounded-lg bg-sheet px-2.5 text-soft shadow-[0_0_0_1px_var(--line)] outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
        <Icon of={Search01Icon} className="size-4" />
        Search
        <kbd className="ml-auto font-sans text-xs font-semibold">⌘K</kbd>
      </button>
      <Views at={at} />
      <CloseToYou />
      <div className="mt-auto pt-4">
        <Account row />
      </div>
    </aside>
  );
}

/** The same on a phone, at the thumb. */
function LowViews({ at }: { at: number }) {
  const waiting = useWaiting();
  const router = useRouter();
  const look = "relative flex h-13 flex-col items-center justify-center gap-1 rounded-lg text-[0.6875rem] font-medium text-soft outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:text-ink";
  const more = VIEWS[at >= LOW ? at : 0];
  return (
    <nav aria-label="Views" className="grid grid-cols-5">
      {VIEWS.slice(0, LOW).map(({ href, label, icon, hue }, n) => (
        <Link key={href} href={href} aria-current={n === at ? "page" : undefined} className={look}>
          <span className="flex" style={n === at ? { color: hue } : undefined}>
            <Icon of={icon} className="size-5" />
          </span>
          {label}
          {href === "/inbox" && !!waiting[href].n && <span aria-hidden className="absolute top-1.5 left-1/2 ml-2 size-2 rounded-full bg-[#e5397f] ring-2 ring-sheet" />}
        </Link>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger render={<button className={look} aria-current={at >= LOW ? "page" : undefined} />}>
          <span className="flex" style={at >= LOW ? { color: more.hue } : undefined}>
            <Icon of={at >= LOW ? more.icon : MoreHorizontalIcon} className="size-5" />
          </span>
          {at >= LOW ? more.label : "More"}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" sideOffset={10} className="w-44">
          {VIEWS.slice(LOW).map(({ href, label, icon, hue }) => (
            <DropdownMenuItem key={href} onClick={() => router.push(href)}>
              <span className="flex" style={{ color: hue }}>
                <Icon of={icon} />
              </span>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}

export function New({ small }: { small?: boolean }) {
  const { set } = useAddress();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size={small ? "icon" : "default"} aria-label="New" />}>
        <Icon of={Add01Icon} />
        {!small && "New"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-44">
        {NEW.map(({ what, label, icon, hue }) => (
          <DropdownMenuItem key={what} onClick={() => set({ new: what }, "push")}>
            <span className="flex" style={{ color: hue }}>
              <Icon of={icon} />
            </span>
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Who is signed in. In the sidebar the name stands beside the face. */
function Account({ row }: { row?: boolean }) {
  const { me, company, sample, manager } = useTeam();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [leave] = useLeaveMutation();
  const [startAgain, { isLoading }] = useStartAgainMutation();
  const [asking, ask] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              aria-label={`Your account, ${me.name}`}
              className={cn("outline-none focus-visible:ring-3 focus-visible:ring-ring/50", row ? "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-groove/60 aria-expanded:bg-groove/60" : "ml-1 rounded-full")}
            />
          }
        >
          <Face name={me.name} className="block" />
          {row && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-semibold">{me.name}</span>
              <span className="block truncate text-[0.8125rem] text-soft">{me.title}</span>
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={row ? "start" : "end"} side={row ? "top" : "bottom"} sideOffset={8} className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block text-sm font-semibold text-ink">{me.name}</span>
              <span className="block font-normal">
                {me.title}, {company}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setTheme(theme === "system" ? (resolvedTheme ?? "light") : "system")}>
            <Icon of={ComputerIcon} />
            Day and night like my computer
            {theme === "system" && <Icon of={Tick02Icon} className="ml-auto" />}
          </DropdownMenuItem>
          {sample && manager && (
            <DropdownMenuItem onClick={() => ask(true)}>
              <Icon of={Refresh01Icon} />
              Start the sample again
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={async () => {
              if (await act(leave())) openNew("/signin");
            }}
          >
            <Icon of={Logout03Icon} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={asking} onOpenChange={ask}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start the sample again?</AlertDialogTitle>
            <AlertDialogDescription>All customers, deals and mails are thrown away and made new, around today. Everybody else has to sign in again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction disabled={isLoading} onClick={async () => (await act(startAgain(), "The sample is new again.")) && ask(false)}>
              Start again
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { now, wide } = useRecord();
  const at = Math.max(0, VIEWS.findIndex((v) => v.paths.some((p) => path.startsWith(p))));
  const [searching, search] = useState(false);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      search((s) => !s);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  return (
    <div className={cn("min-h-dvh lg:grid print:block", now && wide ? "grid-cols-[14.5rem_minmax(0,1fr)_25.5rem]" : "grid-cols-[14.5rem_minmax(0,1fr)]")}>
      <a href="#main" className="no-print fixed top-2 left-2 z-50 -translate-y-20 rounded-lg bg-go px-4 py-2 text-on-go focus:translate-y-0">
        Skip to the content
      </a>
      <Side at={at} onSearch={() => search(true)} />
      <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-0.5 border-b bg-sheet px-(--pad) lg:hidden">
        <Link href="/" aria-label="Alpenglow, to today" className="mr-auto rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="max-sm:hidden">
            <Logo />
          </span>
          <Peak className="size-8 sm:hidden" />
        </Link>
        <Button variant="ghost" size="icon" aria-label="Search" onClick={() => search(true)}>
          <Icon of={Search01Icon} />
        </Button>
        <DayNight />
        <Bell />
        <New small />
        <Account />
      </header>
      <main id="main" tabIndex={-1} className="min-h-dvh min-w-0 bg-sheet px-(--pad) pt-5 pb-28 outline-none lg:border-l lg:pb-12 print:p-0">
        <div className="@container">{children}</div>
      </main>
      <Panel />
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-sheet px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <LowViews at={at} />
      </div>
      <NewThings />
      <SearchBox open={searching} onOpenChange={search} />
    </div>
  );
}

/** Loads who is signed in, listens for news, and draws the frame around every view. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { data, error, refetch } = useStartQuery();
  const router = useRouter();
  const path = usePathname();
  const dispatch = useStoreDispatch();
  const team = useMemo(() => (data && !error ? teamOf(data) : null), [data, error]);
  const out = statusOf(error) === 401;
  const id = team?.me.id;

  useEffect(() => {
    if (out) openNew(`/signin${path === "/" ? "" : `?next=${encodeURIComponent(path)}`}`);
  }, [out, path]);
  useEffect(() => (id ? listen(dispatch, router.push) : undefined), [id, dispatch, router]);

  if (error && !out && !data)
    return (
      <div className="mx-auto grid min-h-svh max-w-md content-center justify-items-start gap-4 px-5">
        <Logo />
        <p>{messageOf(error)}</p>
        <Button onClick={refetch}>Try again</Button>
      </div>
    );
  if (!team)
    return (
      <div className="grid min-h-svh place-items-center" role="status" aria-label="Loading">
        <motion.div animate={{ opacity: [1, 0.45, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
          <Logo />
        </motion.div>
      </div>
    );
  return (
    <TeamContext value={team}>
      <Suspense>
        <RecordProvider>
          <Frame>{children}</Frame>
        </RecordProvider>
      </Suspense>
    </TeamContext>
  );
}
