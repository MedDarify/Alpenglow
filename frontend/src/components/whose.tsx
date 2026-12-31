"use client";

import { PeoplePick } from "@/components/people-pick";
import { Segment } from "@/components/segment";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";

/** Whose things a list shows. It stands in the address. A manager sees everybody's first, or with `own` their own like a rep. */
export function useWho(own = false) {
  const { get } = useAddress();
  const { me, manager, mine } = useTeam();
  const who = get("who") ?? undefined;
  if (who === "all") return undefined;
  return manager ? (who ?? (own ? me.id : undefined)) : mine;
}

export function Whose({ own }: { own?: boolean }) {
  const { set } = useAddress();
  const { me, manager } = useTeam();
  const who = useWho(own);
  if (manager) return <PeoplePick who={who} own={own} onChange={(v) => set({ who: own ? (v === me.id ? null : (v ?? "all")) : v })} />;
  return <Segment label="Whose" items={[{ value: "mine", label: "Mine" }, { value: "all", label: "Everybody's" }]} value={who ? "mine" : "all"} onChange={(v) => set({ who: v === "all" ? "all" : null })} />;
}
