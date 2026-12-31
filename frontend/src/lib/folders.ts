import { InboxIcon, MoonIcon, PackageIcon, SentIcon, StarIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { dayNumber } from "./format";
import type { Thread } from "./types";

export type Folder = "inbox" | "sent" | "star" | "asleep" | "archive";

/** Where a thread lies. "Sent" is what nobody answered yet, and what sleeps comes back on its day. */
export const folderOf = (t: Pick<Thread, "archived" | "sleepsOn" | "answered">, today: string): Exclude<Folder, "star"> => (t.archived ? "archive" : t.sleepsOn && t.sleepsOn > today ? "asleep" : t.answered ? "inbox" : "sent");

export const FOLDERS: Record<Folder, { label: string; icon: IconSvgElement; empty: [string, string] }> = {
  inbox: { label: "Inbox", icon: InboxIcon, empty: ["Nothing waits for you", "New answers from customers show up here."] },
  sent: { label: "Sent", icon: SentIcon, empty: ["Everybody answered", "Mails without an answer show up here."] },
  star: { label: "Starred", icon: StarIcon, empty: ["No mail has a star", "Give a star to what you want to find again."] },
  asleep: { label: "Asleep", icon: MoonIcon, empty: ["Nothing sleeps", "Put a mail to sleep, and it comes back on the day you pick."] },
  archive: { label: "Archive", icon: PackageIcon, empty: ["The archive is empty", "What is done can go here, so the inbox stays short."] },
};

export const inFolder = (all: Thread[], folder: Folder, today: string) => all.filter((t) => (folder === "star" ? t.starred : folderOf(t, today) === folder));

/** Days a customer has waited for our answer. Nothing when it is their turn. */
export const waited = (t: Pick<Thread, "theirs" | "archived" | "touchedAt">, today: string) => (t.theirs && !t.archived ? dayNumber(today) - dayNumber(t.touchedAt) : 0);
