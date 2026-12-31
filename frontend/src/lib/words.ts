import {
  BeerIcon,
  Call02Icon,
  CheckmarkCircle02Icon,
  File02Icon,
  Hospital01Icon,
  Hotel01Icon,
  InboxIcon,
  Mail01Icon,
  NoteIcon,
  OfficeIcon,
  RouteIcon,
  School01Icon,
  SentIcon,
  Target02Icon,
  ThumbsDownIcon,
  UserMultiple02Icon,
  Video01Icon,
  Location01Icon,
  ChampionIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { DoingKind, EventKind, Heat, Part, QuoteState, Source, Stage, StepKind, Trade, Way } from "./types";

type Word = { label: string; icon: IconSvgElement };

/** The four stages a deal goes through while it is open. */
export const OPEN: Stage[] = ["lead", "qualified", "proposal", "terms"];
export const isOpen = (s: Stage) => OPEN.includes(s);

export const TRADES: Record<Trade, Word & { many: string }> = {
  hotel: { label: "Hotel", many: "Hotels", icon: Hotel01Icon },
  school: { label: "School", many: "Schools", icon: School01Icon },
  office: { label: "Office", many: "Offices", icon: OfficeIcon },
  brewery: { label: "Brewery", many: "Breweries", icon: BeerIcon },
  clinic: { label: "Clinic", many: "Clinics", icon: Hospital01Icon },
};

/** How warm somebody is, with the colours that say so. */
export const HEATS: Record<Heat, { label: string; chip: string; bar: string }> = {
  warm: { label: "Warm", chip: "bg-glow-soft text-glow-ink", bar: "bg-glow" },
  mild: { label: "Mild", chip: "bg-amber-soft text-amber-ink", bar: "bg-amber" },
  cold: { label: "Cold", chip: "bg-cold-soft text-cold-ink", bar: "bg-cold" },
};
/** The same borders as on the server. */
export const heatOf = (score: number): Heat => (score >= 65 ? "warm" : score >= 35 ? "mild" : "cold");

export const SOURCES: Record<Source, string> = { website: "Website", referral: "Referral", fair: "Trade fair", partner: "Partner", cold: "Cold call" };
export const PARTS: Record<Part, string> = { signer: "Signs", champion: "On our side", reviewer: "Checks it", user: "Uses it" };
/** `hue` is the colour of the line in front of an event, `ground` the one of its box in the calendar. */
export const EVENTS: Record<EventKind, Word & { hue: string; ground: string }> = {
  call: { label: "Call", icon: Call02Icon, hue: "bg-good", ground: "bg-good-soft text-good-ink" },
  video: { label: "Video call", icon: Video01Icon, hue: "bg-qualified", ground: "bg-cold-soft text-cold-ink" },
  visit: { label: "Visit", icon: Location01Icon, hue: "bg-glow", ground: "bg-glow-soft text-glow-ink" },
  team: { label: "Team", icon: UserMultiple02Icon, hue: "bg-proposal", ground: "bg-[#f1ebff] text-[#5b32b8] dark:bg-[#291f45] dark:text-[#cbb8ff]" },
  focus: { label: "Quiet time", icon: Target02Icon, hue: "bg-lead", ground: "bg-well text-soft" },
};
export const DOINGS: Record<DoingKind, Word & { look: string }> = {
  call: { label: "Call", icon: Call02Icon, look: "text-good" },
  meeting: { label: "Meeting", icon: UserMultiple02Icon, look: "text-qualified" },
  note: { label: "Note", icon: NoteIcon, look: "text-amber" },
  sent: { label: "Mail sent", icon: SentIcon, look: "text-lead" },
  got: { label: "Mail received", icon: InboxIcon, look: "text-[#e5397f]" },
  move: { label: "Moved", icon: RouteIcon, look: "text-lead" },
  quote: { label: "Quote", icon: File02Icon, look: "text-proposal" },
  won: { label: "Won", icon: ChampionIcon, look: "text-good" },
  lost: { label: "Lost", icon: ThumbsDownIcon, look: "text-warn" },
};
export const STEPS: Record<StepKind, Word> = { email: { label: "Email", icon: Mail01Icon }, call: { label: "Call", icon: Call02Icon }, task: { label: "Task", icon: CheckmarkCircle02Icon } };
export const WAYS: Record<Way, { label: string; chip: string }> = {
  running: { label: "Running", chip: "bg-well text-ink" },
  answered: { label: "Answered", chip: "bg-glow-soft text-glow-ink" },
  booked: { label: "Meeting booked", chip: "bg-good-soft text-good-ink" },
  left: { label: "Taken out", chip: "bg-well text-soft" },
  finished: { label: "No answer", chip: "bg-cold-soft text-cold-ink" },
};
export const QUOTES: Record<QuoteState, { label: string; short: string; chip: string }> = {
  draft: { label: "Draft", short: "Draft", chip: "bg-well text-ink" },
  waiting: { label: "Waits for approval", short: "Waits", chip: "bg-amber-soft text-amber-ink" },
  sent: { label: "Sent", short: "Sent", chip: "bg-tint text-tint-ink" },
  signed: { label: "Signed by customer", short: "Signed", chip: "bg-glow-soft text-glow-ink" },
  done: { label: "Signed by both", short: "Done", chip: "bg-good-soft text-good-ink" },
  old: { label: "Replaced", short: "Replaced", chip: "bg-well text-soft" },
};
/** Every stage has its own colour, the same on the board, in lists and in charts. */
export const STAGE_HUE: Record<Stage, string> = { lead: "bg-lead", qualified: "bg-qualified", proposal: "bg-proposal", terms: "bg-terms", won: "bg-good", lost: "bg-warn" };

export const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];
