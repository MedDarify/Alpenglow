import { clock, near } from "./format";
import type { ContactPage, QuoteState, Task } from "./types";
import { isOpen } from "./words";

export type Note = { about: "mail" | "quote" | "task" | "meeting"; text: string; link: string; late?: true };

const QUOTE: Partial<Record<QuoteState, string>> = {
  draft: "The quote is still a draft.",
  waiting: "The quote waits for the manager.",
  sent: "The quote is with them, and nobody has signed yet.",
  signed: "They signed the quote. It needs our signature too.",
};

/** What somebody should know before they talk to a customer: the last mail, the quote, the open tasks and the next meeting. */
export function brief({ contact, threads, deals, next }: Pick<ContactPage, "contact" | "threads" | "deals" | "next">, tasks: Task[], today: string): Note[] {
  const notes: Note[] = [];
  const mail = threads.filter((t) => !t.archived).sort((a, b) => b.touchedAt.localeCompare(a.touchedAt))[0];
  if (mail) {
    const link = `/inbox?mail=${mail.id}`;
    const day = near(mail.touchedAt.slice(0, 10), today);
    notes.push(mail.theirs ? { about: "mail", text: `“${mail.last}” They wrote this ${day} and wait for an answer.`, link, late: true } : { about: "mail", text: `We wrote about “${mail.subject}” ${day}, and no answer came yet.`, link });
  }
  const deal = deals.find((d) => isOpen(d.stage) && d.quote && QUOTE[d.quote]);
  if (deal) notes.push({ about: "quote", text: QUOTE[deal.quote!]!, link: `/deals/${deal.id}` });
  for (const t of tasks.filter((t) => t.who?.id === contact.id && !t.doneAt).sort((a, b) => a.dueOn.localeCompare(b.dueOn)).slice(0, 2)) {
    const late = t.dueOn < today;
    notes.push({ about: "task", text: `${t.text.replace(/\.$/, "")}. ${late ? "This was due" : "Due"} ${near(t.dueOn, today)}.`, link: "/tasks", ...(late && { late }) });
  }
  if (next) {
    const day = next.startsAt.slice(0, 10);
    notes.push({ about: "meeting", text: `${next.title}, ${near(day, today)} at ${clock(next.startsAt)}.`, link: `/calendar?day=${day}` });
  }
  return notes;
}
