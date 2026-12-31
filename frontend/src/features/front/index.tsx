"use client";

import { Coins01Icon, File02Icon, FlashIcon, FireIcon, RouteIcon, Target02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { act, openNew } from "@/lib/act";
import { useEnterMutation, useSamplesQuery } from "@/store/api";
import { Looks } from "./looks";
import { Samples } from "./samples";
import { Top } from "./top";
import { Try } from "./try";

const POINTS = [
  { icon: FireIcon, hue: "#f0523d", title: "Warmth that is counted", text: "From 0 to 100, from what really happened: the last talk, how fast they answer, how often you met." },
  { icon: Coins01Icon, hue: "#f59e0b", title: "Deals with a next step", text: "Every deal says what helps it now. Write to the person who signs, send the quote, or call." },
  { icon: File02Icon, hue: "#8b5cf6", title: "Quotes signed in the browser", text: "Send a link and see when it is opened. When both sides have signed, the deal is won." },
  { icon: RouteIcon, hue: "#e5397f", title: "Mails that ask again", text: "A sequence writes, calls and reminds. It stops for everybody who answers." },
  { icon: Target02Icon, hue: "#12a36f", title: "A forecast with names on it", text: "What is won, what is nearly agreed, and the number everybody gives their word for." },
  { icon: FlashIcon, hue: "#2f86ff", title: "Everybody sees the same", text: "What one person changes is on the screen of all the others in the same second." },
];

const wrap = "mx-auto w-full max-w-[76rem] px-4 sm:px-8";

/** The front page. Its heart can be tried out: see how a customer goes cold, and what the app says then. */
export function Welcome() {
  const { data: samples = [] } = useSamplesQuery();
  const [enter, { isLoading, isSuccess }] = useEnterMutation();
  const busy = isLoading || isSuccess;
  const go = async (s: { email: string; password: string }) => {
    if (await act(enter({ email: s.email, password: s.password }))) openNew("/");
  };
  return (
    <div className="min-h-dvh overflow-x-clip bg-page">
      <div className="border-b bg-sheet">
        <div className={wrap}>
          <Top>
            <Link href="/signin" className={buttonVariants({ variant: "outline" })}>
              Sign in
            </Link>
          </Top>
        </div>
      </div>
      <main>
        <div className="border-b bg-sheet">
          <div className={`${wrap} grid items-center gap-x-16 gap-y-10 py-12 lg:grid-cols-[minmax(0,1fr)_27rem] lg:py-20`}>
            <div className="come">
              <h1 className="max-w-[13ch] text-[clamp(2.5rem,5.2vw,3.875rem)] leading-[1.02] tracking-[-0.05em]">Know which customer goes cold</h1>
              <p className="mt-5 max-w-[30rem] text-[1.0625rem] leading-relaxed text-soft">Alpenglow keeps customers, deals, mail and quotes together. It watches how long nobody has talked, and tells you who to call today.</p>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                {samples[0] ? (
                  <Button size="lg" disabled={busy} onClick={() => go(samples[0])}>
                    {busy ? "Opening..." : "Look around in a sample company"}
                  </Button>
                ) : (
                  <Link href="/signin" className={buttonVariants({ size: "lg" })}>
                    Sign in
                  </Link>
                )}
              </div>
            </div>
            <Try />
          </div>
        </div>
        <div className={`${wrap} py-14 lg:py-20`}>
          <Looks />
        </div>
        <div className="border-y bg-sheet">
          <div className="mx-auto grid max-w-[76rem] sm:grid-cols-2 lg:grid-cols-3">
            {POINTS.map((p) => (
              <section key={p.title} className="border-line px-4 py-8 not-first:border-t sm:px-8 sm:nth-2:border-t-0 sm:even:border-l lg:border-l-0! lg:nth-3:border-t-0 lg:nth-[3n+2]:border-x!">
                <span className="flex" style={{ color: p.hue }}>
                  <Icon of={p.icon} className="size-6" />
                </span>
                <h2 className="mt-3.5 text-base">{p.title}</h2>
                <p className="mt-1.5 max-w-[22rem] leading-relaxed text-soft">{p.text}</p>
              </section>
            ))}
          </div>
        </div>
        {!!samples.length && (
          <section aria-labelledby="in" className={`${wrap} grid items-center gap-x-16 gap-y-6 py-14 lg:grid-cols-[minmax(0,1fr)_27rem] lg:py-20`}>
            <div>
              <h2 id="in" className="text-[clamp(1.75rem,3vw,2.375rem)] leading-[1.08] tracking-[-0.04em]">
                Saltmere sells water stations
              </h2>
              <p className="mt-3 max-w-[30rem] text-base leading-relaxed text-soft">The sample company has a head of sales, five sellers and a hundred customers. Go in as one of them and change what you like.</p>
            </div>
            <Samples all={samples} busy={busy} onPick={go} className="rounded-2xl border bg-sheet p-1.5" />
          </section>
        )}
      </main>
      <footer className="border-t">
        <div className={`${wrap} flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-[0.8125rem] text-soft`}>
          <p>Saltmere, its customers and all numbers are made up.</p>
          <p>
            Faces after{" "}
            <a href="https://www.figma.com/community/file/829741575478342595" className="underline underline-offset-3 hover:text-ink">
              Avatar Illustration System
            </a>{" "}
            by Micah Lanier,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-3 hover:text-ink">
              CC BY 4.0
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
