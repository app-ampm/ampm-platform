import {
  capitalised,
  formatNearDay,
  relativeDay,
  type ClientRequest,
  type ClientRequestMessage,
  type ClientRequestTopic,
  type ClientTeamMember,
  type RequestType,
} from "@ampm/core";
import type { NumberedListItem } from "@ampm/ui";
import type { Href } from "expo-router";

import { kindLabel } from "./ask.format";

/*
 * The words of what a family asks of AMPM (CP-36, CP-37, slice 2d): what it is called, where it stands and who
 * has it. To a client a hotel they ask about is an "enquiry"; only this is a request. No fetching.
 */

/** The page that lists them. */
export const REQUESTS = "/portal/wedding/requests";
export const NEW_REQUEST = "/portal/wedding/requests/new";

/** The list from one of their weddings, whose other parts stand over it. */
export const requestsHref = (weddingId: string): Href => ({
  pathname: REQUESTS,
  params: { wedding: weddingId },
});

export const requestHref = (id: string): Href => `/portal/wedding/requests/${id}`;

/** What a new request starts from: the page of a function knows its wedding, itself, and that it is a change. */
export interface AskAbout {
  readonly weddingId?: string | undefined;
  readonly functionId?: string | undefined;
  /** Where no function is meant: the page of the guests knows that it is about them. */
  readonly topic?: ClientRequestTopic | undefined;
  readonly kind?: RequestType | undefined;
}

/**
 * The form, starting from what the page it was opened from already knows.
 *
 * @example
 * askHref({ weddingId: wedding.id, functionId: fn.id, kind: "change_request" });
 */
export const askHref = ({ weddingId, functionId, topic, kind }: AskAbout): Href => ({
  pathname: NEW_REQUEST,
  params: {
    ...(weddingId ? { wedding: weddingId } : {}),
    ...(functionId ? { function: functionId } : {}),
    ...(topic ? { topic } : {}),
    ...(kind ? { kind } : {}),
  },
});

const firstWord = (name: string): string => name.trim().split(/\s+/)[0] || "AMPM";

/** Who runs the wedding, whom a new request goes to. */
export interface Lead {
  /** In full, for their initials; null until the team is known. */
  readonly fullName: string | null;
  /** What the family calls them; AMPM until the team is known. */
  readonly name: string;
}

/** Whoever runs the wedding, as the family is told of them. */
export function leadOf(team: readonly ClientTeamMember[] | undefined): Lead {
  const fullName = team?.find(({ isLead }) => isLead)?.name ?? null;
  return { fullName, name: fullName ? firstWord(fullName) : "AMPM" };
}

/** Whoever at AMPM has it, by first name; whoever runs the wedding until someone does. */
export const answererName = ({ takenBy }: Pick<ClientRequest, "takenBy">, lead: string): string =>
  takenBy ? firstWord(takenBy.name) : lead;

/** "You", or one of the family by first name. */
const nameFor = ({ id, name }: { readonly id: string; readonly name: string }, readerId: string) =>
  id === readerId ? "You" : firstWord(name);

/** "today", "yesterday", "5 November". */
export function dayWords(iso: string, now: Date): string {
  const day = relativeDay(iso, now);
  return day === "Today" || day === "Yesterday" ? day.toLowerCase() : formatNearDay(iso, now);
}

type Standing = Pick<ClientRequest, "status" | "outcome" | "requestType">;

/** Closed, it says what became of it: nobody asks a family to know what "closed" is. */
const standsAt = ({ status, outcome }: Pick<Standing, "status" | "outcome">) => {
  if (status !== "closed") return status;
  return outcome === "accepted" ? "implemented" : (outcome ?? "answered");
};

const STANDINGS: Readonly<Record<ReturnType<typeof standsAt>, string>> = {
  submitted: "Sent",
  under_review: "Being checked",
  clarification_requested: "Needs your reply",
  answered: "Answered",
  accepted: "Yes",
  implemented: "Done",
  rejected: "Not possible",
  withdrawn: "Taken back",
};

/**
 * Where a request stands, in a word or two.
 *
 * @example
 * standingLabel({ status: "closed", outcome: "accepted" }); // "Done"
 */
export const standingLabel = (request: Pick<Standing, "status" | "outcome">): string =>
  STANDINGS[standsAt(request)];

/** Whether AMPM waits for the family to write back about it. */
export const isWaitingForThem = ({ status }: Pick<ClientRequest, "status">): boolean =>
  status === "clarification_requested";

/** Where a request made of a chat's message stands, under that message. */
export const chatRequestStanding = (status: ClientRequest["status"]): string =>
  status === "closed" ? "Finished" : STANDINGS[status];

/** That AMPM wrote it down for them, and never who did; undefined for one they sent themselves. */
export function writtenDown({
  isWrittenByAmpm,
  isFromChat,
}: Pick<ClientRequest, "isWrittenByAmpm" | "isFromChat">): string | undefined {
  if (isFromChat) return "We wrote it down from the chat, so it doesn’t get lost.";
  return isWrittenByAmpm ? "We wrote it down for you." : undefined;
}

/** Where it stands, in a sentence or two, for the page of one. `who` answers it, by first name. */
export function requestNews(request: ClientRequest, who: string, readerId: string): string {
  const isTaken = request.takenBy !== null;
  switch (standsAt(request)) {
    case "submitted":
      return "Your team has it. Someone looks at it and writes back here.";
    case "under_review":
      return isTaken ? `${who} is checking it, and writes back here.` : "We’re checking it.";
    case "clarification_requested":
      return `${who} needs to know a little more. Write back here, and it goes on.`;
    case "answered":
      return request.status === "closed"
        ? `${who} has answered. Ask again whenever you need to.`
        : `${who} has answered. If something is still open, write back here.`;
    case "accepted":
      return request.requestType === "change_request"
        ? `${who} said yes, and is seeing to it now. If a price goes up, we ask for your yes to it first.`
        : `${who} said yes, and is seeing to it now.`;
    case "implemented":
      return "It’s done.";
    case "rejected":
      return `This one can’t be done. ${who} says why here.`;
    case "withdrawn":
      return `${nameFor(request.askedBy, readerId)} took it back, so nobody is working on it.`;
  }
}

const TOPICS = { hotel: "The hotel", guests: "Guests", money: "Money" } as const;

/** What it is about: a function by its name, "Guests"; null when they named nothing. */
export const aboutWords = ({
  topic,
  function: fn,
}: Pick<ClientRequest, "topic" | "function">): string | null =>
  fn?.name ?? (topic ? TOPICS[topic] : null);

const TOPIC_IN_WORDS = { hotel: "the hotel", guests: "the guests", money: "the money" } as const;

/** Under its name on its own page: "Request 31, about Sangeet", "Request 29, about the hotel", "Request 12". */
export function requestNumber({
  number,
  topic,
  function: fn,
}: Pick<ClientRequest, "number" | "topic" | "function">): string {
  const about = fn?.name ?? (topic ? TOPIC_IN_WORDS[topic] : null);
  return `Request ${number}${about ? `, about ${about}` : ""}`;
}

const DOING: Partial<Record<ClientRequest["status"], string>> = {
  clarification_requested: "asked you something",
  accepted: "is seeing to it",
};

/**
 * Under its name in the list: what it is about, or else what kind it is, and what AMPM says of it.
 *
 * @example
 * requestLine(request); // "Sangeet. Ritu asked you something"
 */
export function requestLine(request: ClientRequest): string {
  const { takenBy, status, requestType } = request;
  const about = aboutWords(request) ?? kindLabel(requestType);
  const doing = takenBy && DOING[status];
  return doing ? `${about}. ${firstWord(takenBy.name)} ${doing}` : about;
}

/** At the end of its row: who has it, or where it stands; "Answer this" while AMPM waits for the family. */
export function rowStanding(request: ClientRequest): string {
  if (isWaitingForThem(request)) return "Answer this";
  return request.status === "under_review" && request.takenBy
    ? `With ${firstWord(request.takenBy.name)}`
    : standingLabel(request);
}

/** Under that while it is open: "Asked today", "Kabir, 18 December". */
export const askedLine = (request: ClientRequest, readerId: string, now: Date): string =>
  request.askedBy.id === readerId
    ? `Asked ${dayWords(request.askedAt, now)}`
    : `${firstWord(request.askedBy.name)}, ${dayWords(request.askedAt, now)}`;

/** The day it was settled: "22 December", "Yesterday". */
export const settledLine = ({ statusSince }: Pick<ClientRequest, "statusSince">, now: Date) =>
  capitalised(dayWords(statusSince, now));

/** Whoever at AMPM has it; the team until someone does. */
const stepTitle = (request: ClientRequest): string => {
  if (request.status === "submitted") return "With your AMPM team";
  return request.status === "under_review" && request.takenBy
    ? `With ${request.takenBy.name}`
    : standingLabel(request);
};

/**
 * How far it has come, in order (ARequest's "Where it stands"): who asked and when, then where it is now. What comes
 * after that nobody can promise, so nothing says it.
 *
 *   <NumberedList items={standingSteps(request, "Ritu", readerId, new Date())} />
 */
export function standingSteps(
  request: ClientRequest,
  who: string,
  readerId: string,
  now: Date,
): readonly NumberedListItem[] {
  const { askedBy, askedAt } = request;
  const by = askedBy.id === readerId ? "you" : firstWord(askedBy.name);
  return [
    { key: "asked", title: "Asked", detail: `${capitalised(dayWords(askedAt, now))}, by ${by}` },
    { key: "now", title: stepTitle(request), detail: requestNews(request, who, readerId) },
  ];
}

type Line = Pick<ClientRequestMessage, "author" | "createdAt">;

/** Under a bubble: "You, 5 November", "Ritu, today". */
export const lineMeta = ({ author, createdAt }: Line, readerId: string, now: Date): string =>
  `${nameFor(author, readerId)}, ${dayWords(createdAt, now)}`;

/** What a screen reader says before it. */
export const spokenLine = ({ author }: Pick<Line, "author">, readerId: string): string =>
  `${nameFor(author, readerId)} said`;
