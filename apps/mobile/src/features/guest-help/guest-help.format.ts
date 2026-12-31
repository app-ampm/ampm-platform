import {
  formatNearDay,
  type GuestAnswerBy,
  type GuestHelpCounts,
  type GuestHelpItem,
  type GuestHelpKind,
  type GuestHelpMaybe,
  type GuestHelpView,
} from "@ampm/core";
import type { EmptyStateProps, StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";
import { firstNameOf } from "@/features/wedding-requests/queue.format";

/* The words of the guests who need the team (TW-57, D-370), and where they lead. No fetching. */

type Named = Pick<GuestHelpItem, "kind" | "name">;

/** Over the open one: who it is, and what they need. */
const TITLE: Readonly<Record<GuestHelpKind, (name: string) => string>> = {
  match: (name) => `We couldn’t find ${name}`,
  new_link: (name) => `${name} needs a new link`,
  correction: (name) => `${name} asks for a change`,
  question: (name) => `${name} has a question`,
};
export const helpTitle = ({ kind, name }: Named): string => TITLE[kind](name);

/** Somebody the list does not know yet: they said who they are, and the team says whose household that is. */
export const isClaim = ({ kind }: Pick<GuestHelpItem, "kind">): boolean =>
  kind === "match" || kind === "new_link";

export const ANSWER_BY_WORDS: Readonly<Record<GuestAnswerBy, string>> = {
  whatsapp: "They’d like a WhatsApp message",
  call: "They’d like a call",
  email: "They’d like an email",
};

/** What they need, in their own words where they wrote any. */
export const helpLine = (item: Named & Pick<GuestHelpItem, "message">): string =>
  item.message ?? helpTitle(item);

/** Which link they came from, inside a sentence. */
export function linkWords({ link: { scope, side } }: Pick<GuestHelpItem, "link">): string {
  if (scope === "household") return "their own link";
  if (side === null) return "the wedding’s link";
  return side === "bride" ? "the bride’s side’s link" : "the groom’s side’s link";
}

/** "once", "twice", "5 times". */
export function timesWords(times: number): string {
  if (times < 3) return times === 2 ? "twice" : "once";
  return `${times} times`;
}

/**
 * Under what they need: who wrote it, or where somebody the list does not know came from.
 *
 * @example
 * underLine(item); // "Asked twice, from the groom’s side’s link"
 */
export function underLine(item: GuestHelpItem): string {
  if (item.message) return item.name;
  const from = linkWords(item);
  return item.timesAsked > 1
    ? `Asked ${timesWords(item.timesAsked)}, from ${from}`
    : `From ${from}`;
}

const inFull = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** How long they have waited, in full: "20 minutes", "3 hours", "2 days". */
export function waited({ createdAt }: Pick<GuestHelpItem, "createdAt">, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return inFull(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? inFull(hours, "hour") : inFull(Math.floor(hours / 24), "day");
}

/** Where one stands, over since when. */
export interface HelpEnd {
  readonly label: string;
  readonly tone: StatusTone;
  readonly under: string;
}

/**
 * At the end of a row: who has it and how long it has waited; once settled, how and when. One nobody has waits for
 * somebody.
 *
 * @example
 * helpEnd(item, me, now); // { label: "Nobody has it", tone: "danger", under: "3 hours" }
 */
export function helpEnd(item: GuestHelpItem, readerId: string | undefined, now: Date): HelpEnd {
  const { status, takenBy, resolvedAt } = item;
  if (status !== "open") {
    const under = resolvedAt ? formatNearDay(resolvedAt, now) : "";
    return status === "resolved"
      ? { label: "Sorted", tone: "success", under }
      : { label: "Closed", tone: "neutral", under };
  }
  const under = waited(item, now);
  if (!takenBy) return { label: "Nobody has it", tone: "danger", under };
  const who = takenBy.id === readerId ? "you" : firstNameOf(takenBy.name);
  return { label: `With ${who}`, tone: "info", under };
}

/** What tells two households of one name apart: who of it is like them, and how large it is. */
export function likeWords({
  guest,
  hasNumber = false,
  people,
  side,
}: Pick<GuestHelpMaybe, "guest" | "people" | "side"> & {
  readonly hasNumber?: boolean;
}): string {
  const who = hasNumber ? `${guest} has this number` : guest;
  return `${who}. ${peopleWords(people)}, ${SIDE_WORDS[side].long.toLowerCase()}`;
}

/**
 * How to reach them, and where they came from or how they would like to hear.
 *
 * @example
 * reachWords(item); // "They gave +91 98… and came from the groom’s side’s link."
 */
export function reachWords(item: GuestHelpItem): string {
  const { phone, email, answerBy } = item;
  const address = (answerBy === "email" && email ? null : phone) ?? email;
  if (isClaim(item)) {
    const from = linkWords(item);
    return address ? `They gave ${address} and came from ${from}.` : `They came from ${from}.`;
  }
  return [address, answerBy && ANSWER_BY_WORDS[answerBy]]
    .filter(Boolean)
    .map((words) => `${words}.`)
    .join(" ");
}

export interface HelpViewOption {
  readonly view: GuestHelpView;
  readonly label: string;
  readonly count?: (counts: GuestHelpCounts) => number;
  /** What to say when it holds none. */
  readonly none: Pick<EmptyStateProps, "title" | "description">;
}

export const HELP_VIEWS: readonly HelpViewOption[] = [
  {
    view: "open",
    label: "Open",
    count: ({ open }) => open,
    none: {
      title: "No guest needs help",
      description: "When a guest can’t find their invitation or writes to us, it shows here.",
    },
  },
  {
    view: "yours",
    label: "Yours",
    count: ({ yours }) => yours,
    none: { title: "You have none", description: "What you take, or are given, shows here." },
  },
  {
    view: "settled",
    label: "Settled",
    none: { title: "Nothing settled yet", description: "What is sorted or closed is kept here." },
  },
];

export const noneIn = (view: GuestHelpView): HelpViewOption["none"] | undefined =>
  HELP_VIEWS.find((option) => option.view === view)?.none;

/** The page of a wedding's guests who need help. */
export const guestHelpHref = (projectId: string): Href => ({
  pathname: "/guests/help",
  params: { wedding: projectId },
});

export const guestHelpItemHref = (projectId: string, helpId: string): Href => ({
  pathname: "/guests/help/[projectId]/[helpId]",
  params: { projectId, helpId },
});

/** One that is not there, or on a wedding of others: both read the same. */
export const HELP_NOT_FOUND = {
  title: "This request isn’t here",
  description: "The link may be old, or it’s for a wedding you aren’t on.",
} as const;
