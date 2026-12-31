"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Find } from "@/components/find";
import { Icon } from "@/components/icon";
import { Segment } from "@/components/segment";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { useWho, Whose } from "@/components/whose";
import { count, eurShort } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useTeam } from "@/lib/team";
import type { Deal } from "@/lib/types";
import { isOpen } from "@/lib/words";
import { useDealsQuery } from "@/store/api";
import { Board } from "./board";
import { Forecast } from "./forecast";
import { List } from "./list";

const LOOKS = [
  { value: "board", label: "Board" },
  { value: "list", label: "List" },
  { value: "forecast", label: "Forecast" },
];
const SHOW = [
  { value: "open", label: "Open" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

export function Deals() {
  const { get, set } = useAddress();
  const { quarters } = useTeam();
  const look = LOOKS.find((l) => l.value === get("look"))?.value ?? "board";
  const show = (look === "list" && SHOW.find((s) => s.value === get("show"))?.value) || "open";
  const who = useWho();
  const [text, setText] = useState("");
  const { data, error, refetch } = useDealsQuery({ who });
  const words = text.trim().toLowerCase();
  const fits = (d: Deal) => !words || [d.account, d.name, d.contact, String(d.number)].some((t) => t.toLowerCase().includes(words));
  const open = (data ?? []).filter((d) => isOpen(d.stage));
  const rows = (show === "open" ? open : (data ?? []).filter((d) => d.stage === show)).filter(fits);
  const sum = (of: "cents" | "weighted") => open.reduce((s, d) => s + d[of], 0);

  return (
    <div className="grid gap-5">
      <Head
        title="Deals"
        right={
          <>
            <Whose />
            <Button onClick={() => set({ new: "deal" }, "push")}>
              <Icon of={Add01Icon} />
              New deal
            </Button>
          </>
        }
      >
        {data ? `${eurShort(sum("cents"))} is open in ${count(open.length, "deal")}. The forecast counts on ${eurShort(sum("weighted"))} of it.` : "\u00a0"}
      </Head>
      {data ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Segment label="How to look at it" items={LOOKS} value={look} onChange={(v) => set({ look: v === "board" ? null : v, show: null })} />
            {look !== "forecast" && <Find label="Find a company or a deal" value={text} onChange={setText} className="w-64 flex-1 @xl:max-w-64 @max-lg:order-last @max-lg:min-w-full" />}
            {look === "list" && <Segment label="Which deals" items={SHOW} value={show} onChange={(v) => set({ show: v === "open" ? null : v })} />}
            {show !== "open" && <span className="text-soft">in {quarters[0].label}</span>}
          </div>
          {look === "forecast" ? (
            <Forecast who={who} deals={data} />
          ) : look === "list" ? (
            rows.length ? (
              <List key={show} deals={rows} over={show === "open" ? undefined : (show as "won" | "lost")} />
            ) : (
              <Empty title="No deal is here" className="bleed border-t">
                {words ? `Nothing fits "${text.trim()}".` : "They show up when a deal is moved."}
              </Empty>
            )
          ) : (
            <Board deals={rows} />
          )}
        </>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <Wait rows={8} />
      )}
    </div>
  );
}
