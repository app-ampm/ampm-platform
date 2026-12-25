import {
  capitalised,
  countWord,
  type GuestAnswerBy,
  type GuestHelpCounts,
  type GuestHelpItem,
  type GuestHelpKind,
  type GuestHelpMaybe,
  type GuestHelpView,
} from "@ampm/core";
import type { EmptyStateProps, StatusChipProps } from "@ampm/ui";
import type { Href } from "expo-router";

import { waitLabel } from "@/features/chat-console/console.format";
import { peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";
import { firstNameOf } from "@/features/wedding-requests/queue.format";

/* The words of the guests who need the team (TW-57, D-370), and where they lead. No fetching. */

interface KindWords {
  /** Over the open one. */
  readonly title: string;
  /** In the list, for one that wrote nothing. */
  readonly line: string;
}

export const KINDS: Readonly<Record<GuestHelpKind, KindWords>> = {
  match: { title: "We couldn’t find them", line: "They couldn’t find their invitation" },
  new_link: { title: "Link doesn’t work", line: "Their link has stopped working" },
  correction: { title: "A change to their reply", line: "Something has changed" },
  question: { title: "They have a question", line: "They have a question" },
};

/** Somebody the list does not know yet: they said who they are, and the team says whose household that is. */
export const isClaim = ({ kind }: Pick<GuestHelpItem, "kind">): boolean =>
  kind === "match" || kind === "new_link";

export const ANSWER_BY_WORDS: Readonly<Record<GuestAnswerBy, string>> = {
  whatsapp: "They’d like a WhatsApp message",
  call: "They’d like a call",
  email: "They’d like an email",
};

/**
 * Over the page: how many wait.
 *
 * @example
 * helpTitle({ open: 4, yours: 1 }); // "Four guests need help"
 */
export function helpTitle(counts: GuestHelpCounts | undefined): string {
  if (!counts) return "Guest help";
  if (counts.open === 0) return "No guest needs help";
  const who = counts.open === 1 ? "guest needs" : "guests need";
  return `${capitalised(countWord(counts.open))} ${who} help`;
}

/** What they need, in their own words where they wrote any. */
export const helpLine = ({ message, kind }: Pick<GuestHelpItem, "message" | "kind">): string =>
  message ?? KINDS[kind].line;

/** "4 min", "3 h", "2 d". */
export function waited({ createdAt }: Pick<GuestHelpItem, "createdAt">, now: Date): string {
  return waitLabel(Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / 60_000)));
}

/** Who has it, in a sentence; nothing for one nobody has. */
export function holderWords(
  { takenBy }: Pick<GuestHelpItem, "takenBy">,
  readerId: string | undefined,
): string | null {
  if (!takenBy) return null;
  return `With ${takenBy.id === readerId ? "you" : firstNameOf(takenBy.name)}`;
}

/** Under what they need: "Harsh Vardhan. With Aman". */
export const underLine = (item: GuestHelpItem, readerId: string | undefined): string =>
  [item.name, holderWords(item, readerId)].filter(Boolean).join(". ");

type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

/** How one stands: whether somebody has it, or how it was settled. */
export function helpChip({ status, takenBy }: Pick<GuestHelpItem, "status" | "takenBy">): Chip {
  if (status === "resolved") return { label: "Sorted", tone: "success" };
  if (status === "closed") return { label: "Closed", tone: "neutral" };
  return takenBy
    ? { label: "Being helped", tone: "info" }
    : { label: "Waiting", tone: "warning", icon: null };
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

/** Which link they came from. */
export function linkWords({ link: { scope, side } }: Pick<GuestHelpItem, "link">): string {
  if (scope === "household") return "Their own link";
  if (side === null) return "The wedding’s link";
  return side === "bride" ? "The bride’s side’s link" : "The groom’s side’s link";
}

/** "Once", "Twice", "5 times". */
export function timesWords(times: number): string {
  if (times < 3) return times === 2 ? "Twice" : "Once";
  return `${times} times`;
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
