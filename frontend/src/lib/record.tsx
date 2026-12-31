"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useMedia } from "@/lib/hooks";
import { useAddress } from "@/lib/link";

/**
 * What stands open beside a list. It is in the address (?open=deal.4f1c), so a link shows somebody else the same thing. The
 * list says in which order its lines are, and the arrows of the panel go through them.
 */
export type Kind = "contact" | "deal" | "company";
export const PLACES: Record<Kind, string> = { contact: "/contacts", deal: "/deals", company: "/companies" };

type Order = { label: string; keys: string[]; auto: boolean };
const NONE: Order = { label: "", keys: [], auto: false };

type State = {
  /** There is room for the panel beside the list. Else it comes over it. */
  wide: boolean;
  now?: { key: string; kind: Kind; id: string };
  order: Order;
  put: (order: Order) => void;
  show: (key: string, how?: "push" | "replace") => void;
  close: () => void;
};
const RecordContext = createContext<State | null>(null);

/** "deal.4f1c" is a deal. Anything else is nothing. */
export function read(key: string | undefined) {
  const [kind, id] = key?.split(".") ?? [];
  return key && id && Object.hasOwn(PLACES, kind) ? { key, kind: kind as Kind, id } : undefined;
}

export function RecordProvider({ children }: { children: React.ReactNode }) {
  const { get, set } = useAddress();
  const [order, put] = useState(NONE);
  const wide = useMedia("(min-width: 80rem)");
  const byItself = order.auto && wide;
  const key = get("open") ?? (byItself ? order.keys[0] : undefined);
  const value = useMemo<State>(
    () => ({ wide, now: read(key), order, put, show: (key, how = "push") => set({ open: key }, how), close: () => set({ open: byItself ? "none" : null }) }),
    [wide, key, order, set, byItself],
  );
  return <RecordContext value={value}>{children}</RecordContext>;
}

export function useRecord() {
  const open = useContext(RecordContext);
  if (!open) throw new Error("useRecord works only inside the shell");
  return open;
}

/** Tells the panel which lines a list has. With `auto` the first one is open from the start, where there is room for it. */
export function useOrder(label: string, keys: string[], auto = false) {
  const { put } = useRecord();
  const all = keys.join(" ");
  useEffect(() => put({ label, keys: all ? all.split(" ") : [], auto }), [put, label, all, auto]);
  useEffect(() => () => put(NONE), [put]);
}

/** A link to a page of its own. A plain press opens it beside the list instead. */
export function Open({ kind, id, ...rest }: { kind: Kind; id: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const { now, show } = useRecord();
  const key = `${kind}.${id}`;
  return (
    <Link
      href={`${PLACES[kind]}/${id}`}
      prefetch={false}
      aria-current={now?.key === key || undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (now?.key !== key) show(key);
      }}
      {...rest}
    />
  );
}

/** For a whole line of a table. The name inside it is the link for the keyboard. */
export function useLine() {
  const { now, show } = useRecord();
  return (kind: Kind, id: string) => {
    const key = `${kind}.${id}`;
    return {
      "data-now": now?.key === key || undefined,
      onClick: (e: React.MouseEvent) => {
        if (!e.defaultPrevented && now?.key !== key) show(key);
      },
    };
  };
}
