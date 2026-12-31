"use client";

import { createContext, useContext } from "react";
import type { Person, Stage, Start } from "./types";

/** What every view needs: who I am, who the others are, the quarters, the stages and the price list. */
export type Team = Start & {
  person: (id: string | null | undefined) => Person | undefined;
  sellers: Person[];
  manager: boolean;
  /** The words and the chance of a stage. */
  at: (stage: Stage) => { label: string; chance: number };
  /** Whose things a list shows when nobody was picked: a rep sees their own, a manager everybody's. */
  mine: string | undefined;
};

export function teamOf(start: Start): Team {
  const all = new Map(start.people.map((p) => [p.id, p]));
  const manager = start.me.role === "manager";
  return {
    ...start,
    person: (id) => (id ? all.get(id) : undefined),
    sellers: start.people.filter((p) => p.sells),
    manager,
    at: (stage) => start.stages.find((s) => s.stage === stage) ?? { label: stage, chance: 0 },
    mine: manager ? undefined : start.me.id,
  };
}

export const TeamContext = createContext<Team | null>(null);

export function useTeam() {
  const team = useContext(TeamContext);
  if (!team) throw new Error("useTeam works only inside the shell");
  return team;
}
