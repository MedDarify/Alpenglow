"use client";

import { Face } from "@/components/face";
import { Pick } from "@/components/pick";
import { useTeam } from "@/lib/team";

/** Everybody, or one person of the team. With `own` that can be oneself. */
export function PeoplePick({ who, own, onChange }: { who?: string; own?: boolean; onChange: (id: string | undefined) => void }) {
  const { me, sellers } = useTeam();
  const people = own && !sellers.some((p) => p.id === me.id) ? [me, ...sellers] : sellers;
  const faces = (
    <span className="flex items-center gap-2">
      <span className="flex -space-x-1.5 in-data-[slot=select-item]:hidden">
        {sellers.slice(0, 3).map((p) => (
          <Face key={p.id} name={p.name} className="size-5 ring-[1.5px] ring-sheet" />
        ))}
      </span>
      Everybody
    </span>
  );
  return (
    <Pick
      label="Whose"
      look="bar"
      none={faces}
      value={who ?? ""}
      onChange={(v) => onChange(v || undefined)}
      options={people.map((p) => ({
        value: p.id,
        label: (
          <span className="flex items-center gap-2">
            <Face name={p.name} className="size-5" />
            {p.name}
          </span>
        ),
      }))}
    />
  );
}
