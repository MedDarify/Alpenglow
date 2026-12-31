"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import type { Deal } from "@/lib/types";
import { useMoveDealMutation } from "@/store/api";

const USUAL = ["The price was too high", "They chose somebody else", "There is no budget this year", "They stopped answering"];

/** Asks why a deal is lost. Without a reason nobody learns from it. */
export function Lost({ deal, onClose }: { deal: Deal | null; onClose: () => void }) {
  const [move] = useMoveDealMutation();
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => {
    onClose();
    setWhy("");
  };
  return (
    <Modal title={deal ? `Why did we lose ${deal.account}?` : "Lost"} note="The reasons come together in the reports." open={!!deal} onClose={close}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!deal) return;
          setBusy(true);
          if (await act(move({ id: deal.id, from: deal.stage, to: "lost", why }), `${deal.account} is marked as lost.`)) close();
          setBusy(false);
        }}
      >
        <Field label="The reason">{(p) => <Input {...p} autoFocus maxLength={140} required value={why} onChange={(e) => setWhy(e.target.value)} />}</Field>
        <div className="flex flex-wrap gap-2">
          {USUAL.map((u) => (
            <Button key={u} type="button" size="xs" variant="outline" aria-pressed={why === u} className="aria-pressed:border-main aria-pressed:bg-tint" onClick={() => setWhy(u)}>
              {u}
            </Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" disabled={busy || !why.trim()}>
            Mark as lost
          </Button>
          <Button type="button" variant="ghost" onClick={close}>
            Keep it open
          </Button>
        </div>
      </form>
    </Modal>
  );
}
