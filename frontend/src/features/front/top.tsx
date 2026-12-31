"use client";

import Link from "next/link";
import { DayNight } from "@/components/day-night";
import { Logo } from "@/components/logo";
import { useReady } from "@/lib/hooks";

export function Top({ children }: { children?: React.ReactNode }) {
  const ready = useReady();
  return (
    <header className="flex h-16 items-center justify-between">
      <Link href="/" aria-label="Alpenglow, the front page" className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <Logo />
      </Link>
      <div className="flex items-center gap-2">
        {ready && <DayNight />}
        {children}
      </div>
    </header>
  );
}
