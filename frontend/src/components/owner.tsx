"use client";

import { Face } from "@/components/face";
import { Field } from "@/components/field";
import { Pick } from "@/components/pick";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";

const Name = ({ name }: { name: string }) => (
  <span className="flex items-center gap-2">
    <Face name={name} className="size-5" />
    {name}
  </span>
);

/** Who looks after something. A manager gives it to anybody, a rep keeps their own. `team` allows nobody in particular. */
export function Owner({ label = "Looked after by", value, onChange, error, team, everybody }: { label?: string; value: string | null; onChange: (id: string | null) => void; error?: unknown; team?: string; everybody?: boolean }) {
  const { manager, sellers, people, person, me } = useTeam();
  return (
    <Field label={label} error={errorOf(error, "ownerId")}>
      {(p) =>
        manager ? (
          <Pick {...p} className="w-full" none={team} value={value ?? ""} onChange={(id) => (id || team) && onChange(id || null)} options={(everybody ? people : sellers).map((s) => ({ value: s.id, label: <Name name={s.name} /> }))} />
        ) : (
          <div id={p.id} className="flex h-10 items-center">
            <Name name={person(value)?.name ?? me.name} />
          </div>
        )
      }
    </Field>
  );
}
