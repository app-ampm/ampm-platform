import {
  capitalised,
  countWord,
  type ClientRequestStatus,
  type StaffClientRequest,
  type StaffClientRequestCounts,
  type StaffRequestView,
} from "@ampm/core";
import type { EmptyStateProps } from "@ampm/ui";
import type { Href } from "expo-router";

import type { StatusMarkProps } from "@/components/status-mark";
import { aboutWords, dayWords } from "@/features/requests/requests.format";

/*
 * The words of the families' requests as the team works on them (TW-42, slice 2e). They differ from the family's
 * own (`features/requests`): "Sent" to the one who asked is "New" to whoever has to answer. No fetching.
 */

/** The page of every wedding's requests. */
export const TEAM_REQUESTS = "/weddings/requests";

/** The page to answer one on. */
export const teamRequestHref = (requestId: string): Href => ({
  pathname: "/weddings/requests/[requestId]",
  params: { requestId },
});

/** What a request that is not there means, or one that is not this person's: the server never says which. */
export const REQUEST_NOT_FOUND = {
  title: "This request isn’t here",
  description: "The link may be old, or it’s for a wedding you aren’t on.",
} as const;

const STANDINGS: Readonly<Record<ClientRequestStatus, StatusMarkProps>> = {
  submitted: { label: "New", tone: "danger" },
  under_review: { label: "Being checked", tone: "info" },
  clarification_requested: { label: "With the family", tone: "neutral" },
  answered: { label: "Answered", tone: "success" },
  accepted: { label: "To do", tone: "info" },
  rejected: { label: "Said no", tone: "neutral" },
  implemented: { label: "Done", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
  withdrawn: { label: "Taken back", tone: "neutral" },
};

/** Where a request stands, in the team's words: gold while nobody has it. */
export const teamRequestChip = (status: ClientRequestStatus): StatusMarkProps => STANDINGS[status];

export const firstNameOf = (name: string): string => name.trim().split(/\s+/)[0] || name;

/** Who has it, at the end of its row: "You", "Ritu", or nobody yet. */
export function holderWords(
  { takenBy, status }: Pick<StaffClientRequest, "takenBy" | "status">,
  readerId: string | undefined,
): string {
  if (!takenBy) return status === "submitted" ? "Nobody yet" : "Nobody";
  return takenBy.id === readerId ? "You" : firstNameOf(takenBy.name);
}

/** The lists whose rows stand in different places, so each says where rather than who has it. */
const MIXED: readonly StaffRequestView[] = ["yours", "settled"];

/**
 * What a row has at its end: that it is new, in gold; who has it where all of them stand in one place; where it stands
 * among one's own and the finished.
 *
 * @example
 * rowEnd(request, "to_answer", userId); // { label: "Ritu" }
 */
export function rowEnd(
  request: Pick<StaffClientRequest, "takenBy" | "status">,
  view: StaffRequestView,
  readerId: string | undefined,
): StatusMarkProps {
  if (request.status === "submitted" || MIXED.includes(view)) return STANDINGS[request.status];
  return { label: holderWords(request, readerId) };
}

export interface LineOptions {
  readonly now: Date;
  /** On the page of every wedding, where each line says whose it is. */
  readonly showsWedding: boolean;
}

/**
 * Under a request's name: who asked, when and about what.
 *
 * @example
 * requestLineFor(request, { now, showsWedding: false }); // "Ananya, 5 November, Sangeet"
 */
export function requestLineFor(request: StaffClientRequest, { now, showsWedding }: LineOptions) {
  const asked = [
    firstNameOf(request.askedBy.name),
    dayWords(request.askedAt, now),
    aboutWords(request),
  ]
    .filter(Boolean)
    .join(", ");
  return showsWedding ? `${request.wedding.name}. ${asked}` : asked;
}

/** A row read as one: what it is, who asked, where it stands and who has it. */
export function requestSpoken(
  request: StaffClientRequest,
  options: LineOptions & { readonly readerId: string | undefined },
): string {
  const holder = holderWords(request, options.readerId);
  const has = request.takenBy ? `With ${holder === "You" ? "you" : holder}` : `${holder} has it`;
  return [
    request.title,
    requestLineFor(request, options),
    STANDINGS[request.status].label,
    has,
  ].join(". ");
}

const are = (count: number, what: string): string =>
  `${countWord(count)} ${count === 1 ? "is" : "are"} ${what}`;

/**
 * How things stand, under the title: "One is new, one is being checked".
 *
 * @example
 * queueSentence({ ...counts, new: 0, checking: 0, withFamily: 2 }); // "Nothing waits on us. Two are with the family"
 */
export function queueSentence(counts: StaffClientRequestCounts): string {
  const waiting = [
    counts.new > 0 ? are(counts.new, "new") : null,
    counts.checking > 0 ? are(counts.checking, "being checked") : null,
  ].filter((part) => part !== null);
  if (waiting.length > 0) return capitalised(waiting.join(", "));
  if (counts.withFamily === 0) return "Nothing waits on us";
  return `Nothing waits on us. ${capitalised(are(counts.withFamily, "with the family"))}`;
}

/**
 * On the way to them from the weddings: how many this reader has to see to, or how they stand.
 *
 * @example
 * doorSentence({ ...counts, forYou: 3 }); // "Three wait for you"
 */
export const doorSentence = (counts: StaffClientRequestCounts): string =>
  counts.forYou === 0
    ? queueSentence(counts)
    : `${capitalised(countWord(counts.forYou))} ${counts.forYou === 1 ? "waits" : "wait"} for you`;

export interface QueueViewOption {
  readonly view: StaffRequestView;
  readonly label: string;
  readonly count: (counts: StaffClientRequestCounts) => number;
  /** What to say when it holds none. */
  readonly none: Pick<EmptyStateProps, "title" | "description">;
}

const VIEWS: readonly QueueViewOption[] = [
  {
    view: "to_answer",
    label: "To answer",
    count: (counts) => counts.new + counts.checking,
    none: { title: "Nothing to answer", description: "What a family asks shows here." },
  },
  {
    view: "yours",
    label: "Yours",
    count: (counts) => counts.yours,
    none: { title: "You have none", description: "What you take, or are given, shows here." },
  },
  {
    view: "with_family",
    label: "With them",
    count: (counts) => counts.withFamily,
    none: {
      title: "Nothing waits on a family",
      description: "When you ask them something, it waits here until they write back.",
    },
  },
  {
    view: "to_do",
    label: "To do",
    count: (counts) => counts.toDo,
    none: {
      title: "Nothing left to do",
      description: "A change you say yes to stays here until it is done.",
    },
  },
  {
    view: "settled",
    label: "Finished",
    count: (counts) => counts.settled,
    none: { title: "Nothing finished yet", description: "What is answered is kept here." },
  },
];

/** The ways to look at the queue; its reader's own only for someone who takes requests on. */
export const queueViews = (takesThemOn: boolean): readonly QueueViewOption[] =>
  VIEWS.filter(({ view }) => takesThemOn || view !== "yours");

export const noneIn = (view: StaffRequestView): QueueViewOption["none"] | undefined =>
  VIEWS.find((option) => option.view === view)?.none;
