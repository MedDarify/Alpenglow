import { describe, expect, it } from "vitest";
import type { Deal, StageRow } from "@/lib/types";
import { cool, MOST } from "./front/cool";
import { inside } from "./front/signin";
import { whys } from "./reports";
import { leak, reaches } from "./reports/river";
import { groupOf } from "./tasks";

describe("the front page", () => {
  it("gets colder with every day", () => {
    const all = Array.from({ length: MOST + 1 }, (_, i) => cool(i));
    expect(all[0]).toBeGreaterThanOrEqual(95);
    expect(all.every((n, i) => i === 0 || n <= all[i - 1])).toBe(true);
    expect(all[MOST]).toBeLessThan(35); // the slider reaches the cold
  });
  it("sends nobody to another site after signing in", () => {
    expect(inside("/deals/4f1c?x=1")).toBe("/deals/4f1c?x=1");
    for (const next of [null, "", "//evil.test", "/\\evil.test", "https://evil.test", "javascript:alert(1)"]) expect(inside(next)).toBe("/");
  });
});

describe("tasks", () => {
  it("lie in the group of their day", () => {
    const at = (dueOn: string, doneAt: string | null = null) => groupOf({ dueOn, doneAt }, "2026-12-30");
    expect([at("2026-12-29"), at("2026-12-30"), at("2027-01-03"), at("2027-01-04"), at("2026-12-01", "2026-12-30T08:00:00Z")]).toEqual(["late", "today", "week", "later", "done"]);
  });
});

describe("reports", () => {
  const rows = [
    { stage: "lead", came: 200, onward: 8_000 },
    { stage: "qualified", came: 150, onward: 7_000 },
    { stage: "terms", came: 100, onward: 9_000 },
  ] as StageRow[];
  it("ends the river with what was won", () => expect(reaches(rows, 81).at(-1)).toEqual({ stage: "won", came: 81 }));
  it("finds the stage where the most is lost", () => {
    expect(leak(rows)?.stage).toBe("qualified");
    expect(leak([])).toBeUndefined();
  });
  it("counts why deals were lost", () => {
    const d = (stage: string, lostWhy: string | null, cents = 100) => ({ stage, lostWhy, cents }) as Deal;
    expect(whys([d("lost", "Too expensive"), d("lost", null), d("won", null), d("lost", "Too expensive", 50)])).toEqual([
      { why: "Too expensive", n: 2, cents: 150 },
      { why: "Nobody wrote it down", n: 1, cents: 100 },
    ]);
  });
});
