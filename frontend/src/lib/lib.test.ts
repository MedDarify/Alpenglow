import { describe, expect, it } from "vitest";
import { brief } from "./brief";
import { change, steps } from "./chart";
import { faceOf, markOf, SHAPES, tintOf } from "./face";
import { folderOf, inFolder, waited } from "./folders";
import { addDays, clock, count, eur, eur0, eurShort, length, near, percent, share, times, when } from "./format";
import { errorOf, messageOf, otherError } from "./problem";
import { read } from "./record";
import { exact, net } from "./sum";
import type { Contact, Deal, Event, Task, Thread } from "./types";
import { dropped, hours, lay, minutes, moment, mondayOf } from "./week";
import { heatOf } from "./words";

const TODAY = "2026-12-30"; // a Wednesday

describe("format", () => {
  it("writes money from whole cents", () => {
    expect(eur(3_281_640)).toBe("€32,816.40");
    expect(eur(5)).toBe("€0.05");
    expect(eur(-120_000)).toBe("-€1,200");
    expect(eur0(3_281_650)).toBe("€32,817");
  });
  it("makes money short for narrow places", () => {
    expect(eurShort(5_480_000)).toBe("€54.8K");
    expect(eurShort(75_305_200)).toBe("€753K");
    expect(eurShort(99_960_000)).toBe("€1M"); // not "€1000K"
    expect(eurShort(98_000)).toBe("€980");
    expect(eurShort(0)).toBe("€0");
  });
  it("says how far a day is", () => {
    expect([near(TODAY, TODAY), near("2026-12-31", TODAY), near("2027-01-04", TODAY), near("2026-12-29", TODAY), near("2026-12-20", TODAY), near("2027-02-01", TODAY)]).toEqual(["today", "tomorrow", "in 5 days", "yesterday", "10 days ago", "1 Feb"]);
  });
  it("reads every time as the time of the company", () => {
    expect(clock("2026-12-30T00:05:00Z")).toBe("00:05");
    expect(when("2026-12-30T14:30:00Z", TODAY)).toBe("14:30");
    expect(when("2026-12-29T23:59:00Z", TODAY)).toBe("yesterday");
  });
  it("counts over the end of a year", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
  it("puts parts and counts into words", () => {
    expect(percent(share(1, 3))).toBe("33%");
    expect(share(5, 0)).toBe(0);
    expect([length(45), length(60), length(90)]).toEqual(["45 min", "1 h", "1 h 30"]);
    expect([count(1, "deal"), count(2, "deal"), count(2, "is", "are")]).toEqual(["1 deal", "2 deals", "2 are"]);
    expect([times(1), times(2), times(3)]).toEqual(["once", "twice", "3 times"]);
  });
});

describe("quotes", () => {
  const lines = [
    { qty: 9, cents: 248_000 },
    { qty: 2, cents: 315_000 },
  ];
  it("takes the discount off", () => expect(net(lines, 800)).toEqual({ full: 2_862_000, off: 228_960, total: 2_633_040 }));
  it("rounds half a cent up, like the server", () => expect(net([{ qty: 1, cents: 5 }], 1_000)).toEqual({ full: 5, off: 1, total: 4 }));
  it("reads a discount exactly", () => expect([exact(800), exact(1_050), exact(825)]).toEqual(["8%", "10.5%", "8.25%"]));
});

describe("charts", () => {
  it("has round steps, at most five", () => {
    expect(steps(65_000_000)).toEqual([20_000_000, 40_000_000, 60_000_000]);
    expect(steps(0)).toEqual([]);
    for (const top of [7, 130, 990, 12_345_678]) expect(steps(top).length).toBeLessThanOrEqual(5);
  });
  it("compares only with something", () => {
    expect(change(150, 100)).toBe(50);
    expect(change(5, 0)).toBeNull();
  });
});

describe("faces and logos", () => {
  it("always draws the same for the same name", () => {
    expect(markOf("Casa Verde")).toEqual(markOf("Casa Verde"));
    expect(markOf("Casa Verde").shape).toBeLessThan(SHAPES);
    expect(tintOf("Ines Duarte")).toBe(tintOf("Ines Duarte"));
  });
  it("puts any name into an address", () => expect(faceOf("Zoë / Ångström")).toBe("/face/Zo%C3%AB%20%2F%20%C3%85ngstr%C3%B6m"));
});

describe("warmth", () => it("has the borders of the server", () => expect([0, 34, 35, 64, 65, 100].map(heatOf)).toEqual(["cold", "cold", "mild", "mild", "warm", "warm"])));

describe("what is open in the address", () => {
  it("knows its three kinds", () => expect(read("deal.4f1c")).toEqual({ key: "deal.4f1c", kind: "deal", id: "4f1c" }));
  it("ignores everything else", () => {
    for (const key of [undefined, "", "none", "deal", "deal.", "toString.x", "secret.1"]) expect(read(key)).toBeUndefined();
  });
});

describe("problems", () => {
  const wrong = { status: 422, message: "This name is taken.", field: "name" };
  it("stand under their field", () => {
    expect(errorOf(wrong, "name")).toBe("This name is taken.");
    expect(errorOf(wrong, "email")).toBeUndefined();
    expect(otherError(wrong, ["name"])).toBeUndefined();
    expect(otherError(wrong, ["email"])).toBe("This name is taken.");
  });
  it("never show what the machine says", () => expect(messageOf(new TypeError("x is undefined"))).toBe("Something went wrong. Try again."));
});

const thread = (x: Partial<Thread>) => ({ id: "t", subject: "Rooftop", last: "The shaft it is.", touchedAt: "2026-12-29T10:00:00Z", theirs: true, answered: true, archived: false, starred: false, sleepsOn: null, ...x }) as Thread;

describe("folders", () => {
  it("puts every mail into one", () => {
    expect(folderOf(thread({}), TODAY)).toBe("inbox");
    expect(folderOf(thread({ answered: false }), TODAY)).toBe("sent");
    expect(folderOf(thread({ sleepsOn: "2027-01-04" }), TODAY)).toBe("asleep");
    expect(folderOf(thread({ archived: true, sleepsOn: "2027-01-04" }), TODAY)).toBe("archive");
  });
  it("wakes a mail on its day", () => expect(folderOf(thread({ sleepsOn: TODAY }), TODAY)).toBe("inbox"));
  it("finds stars everywhere", () => expect(inFolder([thread({ starred: true, archived: true }), thread({})], "star", TODAY)).toHaveLength(1));
  it("counts how long a customer waits", () => {
    expect(waited(thread({ touchedAt: "2026-12-27T23:00:00Z" }), TODAY)).toBe(3);
    expect(waited(thread({ theirs: false, touchedAt: "2026-12-01T10:00:00Z" }), TODAY)).toBe(0);
  });
});

const event = (id: string, from: string, to: string, day = TODAY) => ({ id, startsAt: moment(day, from), endsAt: moment(day, to) }) as Event;

describe("the calendar", () => {
  it("starts the week on Monday", () => expect([mondayOf(TODAY), mondayOf("2026-12-28"), mondayOf("2027-01-03")]).toEqual(["2026-12-28", "2026-12-28", "2026-12-28"]));
  it("counts minutes from midnight", () => expect(minutes("2026-12-30T10:30:00Z")).toBe(630));
  it("puts what overlaps beside each other", () => {
    const laid = lay([event("b", "10:30", "11:30"), event("a", "10:00", "11:00"), event("c", "11:00", "12:00"), event("d", "14:00", "15:00")], TODAY);
    expect(laid.map((l) => [l.event.id, l.place, l.of])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 2], // takes the place of a, which is over
      ["d", 0, 1],
    ]);
  });
  it("shows only the part of a night that lies in the day", () => {
    const night = { ...event("n", "23:00", "23:30"), endsAt: "2026-12-31T02:00:00Z" };
    expect(lay([night], TODAY)[0]).toMatchObject({ from: 23 * 60, to: 24 * 60 });
    expect(lay([night], "2026-12-31")[0]).toMatchObject({ from: 0, to: 120 });
    expect(lay([night], "2027-01-01")).toEqual([]);
  });
  it("shows a working day, and more when it must", () => {
    expect(hours([])).toEqual([8, 18]);
    expect(hours(lay([event("e", "06:30", "07:00"), event("l", "18:30", "19:15")], TODAY))).toEqual([6, 20]);
  });
  it("drops an event on a quarter of an hour, inside of the day", () => {
    expect(dropped(600, 30, 52)).toBe(645);
    expect(dropped(30, 30, -500)).toBe(0);
    expect(dropped(1380, 60, 500)).toBe(1380);
  });
});

describe("before you talk", () => {
  const contact = { id: "c1" } as Contact;
  const task = (x: Partial<Task>) => ({ id: "x", text: "Send the plan.", dueOn: "2026-12-28", who: { id: "c1" }, doneAt: null, ...x }) as Task;
  it("says nothing when nothing is open", () => expect(brief({ contact, threads: [], deals: [], next: null }, [], TODAY)).toEqual([]));
  it("names the mail, the quote and what is late", () => {
    const notes = brief({ contact, threads: [thread({})], deals: [{ id: "d1", stage: "proposal", quote: "signed" } as Deal], next: null }, [task({}), task({ id: "y", doneAt: "2026-12-29T10:00:00Z" }), task({ id: "z", who: { id: "c2" } as Task["who"] })], TODAY);
    expect(notes.map((n) => n.about)).toEqual(["mail", "quote", "task"]);
    expect(notes[2]).toMatchObject({ text: "Send the plan. This was due 2 days ago.", late: true });
  });
});
