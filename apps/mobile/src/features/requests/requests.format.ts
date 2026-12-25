import {
  formatShortDay,
  relativeDay,
  type ClientRequest,
  type ClientRequestMessage,
  type ClientRequestTopic,
  type ClientTeamMember,
  type RequestType,
} from "@ampm/core";
import type { SceneName, StatusChipProps } from "@ampm/ui";
import type { Href } from "expo-router";

import { functionLook, type FunctionLook } from "@/features/wedding-functions/function-look";

/*
 * The words of what a family asks of AMPM (CP-36, CP-37, slice 2d): what it is called, where it stands and who
 * has it. To a client a hotel they ask about is an "enquiry"; only this is a request. No fetching.
 */

/** The page that lists them. */
export const REQUESTS = "/portal/wedding/requests";
export const NEW_REQUEST = "/portal/wedding/requests/new";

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

/** "today", "yesterday", "5 Nov". */
export function dayWords(iso: string, now: Date): string {
  const day = relativeDay(iso, now);
  return day === "Today" || day === "Yesterday" ? day.toLowerCase() : formatShortDay(iso, now);
}

type Standing = Pick<ClientRequest, "status" | "outcome" | "requestType">;

/** Closed, it says what became of it: nobody asks a family to know what "closed" is. */
const standsAt = ({ status, outcome }: Pick<Standing, "status" | "outcome">) => {
  if (status !== "closed") return status;
  return outcome === "accepted" ? "implemented" : (outcome ?? "answered");
};

type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

const CHIPS: Readonly<Record<ReturnType<typeof standsAt>, Chip>> = {
  submitted: { label: "Sent", tone: "warning" },
  under_review: { label: "Being checked", tone: "info" },
  clarification_requested: { label: "Needs your reply", tone: "danger", icon: "message" },
  answered: { label: "Answered", tone: "success" },
  accepted: { label: "Yes", tone: "success" },
  implemented: { label: "Done", tone: "success" },
  rejected: { label: "Not possible", tone: "neutral", icon: "x" },
  withdrawn: { label: "Taken back", tone: "neutral", icon: "undo" },
};

/**
 * Where a request stands, on a chip.
 *
 * @example
 * requestChip({ status: "closed", outcome: "accepted" }); // { label: "Done", tone: "success" }
 */
export const requestChip = (request: Pick<Standing, "status" | "outcome">): Chip =>
  CHIPS[standsAt(request)];

/** Where a request made of a chat's message stands, under that message. */
export const chatRequestStanding = (status: ClientRequest["status"]): string =>
  status === "closed" ? "Finished" : CHIPS[status].label;

/** That AMPM wrote it down for them, and never who did; undefined for one they sent themselves. */
export function writtenDown({
  isWrittenByAmpm,
  isFromChat,
}: Pick<ClientRequest, "isWrittenByAmpm" | "isFromChat">): string | undefined {
  if (isFromChat) return "We wrote it down from the chat, so it doesn’t get lost.";
  return isWrittenByAmpm ? "We wrote it down for you." : undefined;
}

/** How far along it is, a flower a step; null for one that came to nothing. */
export function requestSteps(
  request: Standing,
): { readonly steps: number; readonly done: number } | null {
  const steps = request.requestType === "change_request" ? 4 : 3;
  switch (standsAt(request)) {
    case "submitted":
      return { steps, done: 1 };
    case "under_review":
    case "clarification_requested":
      return { steps, done: 2 };
    case "answered":
    case "accepted":
      return { steps, done: 3 };
    case "implemented":
      return { steps, done: steps };
    case "rejected":
    case "withdrawn":
      return null;
  }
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

/** "You, 5 Nov"; on a phone the day alone, when it is the reader's own. */
export const askedLine = (request: ClientRequest, readerId: string, now: Date): string =>
  `${nameFor(request.askedBy, readerId)}, ${dayWords(request.askedAt, now)}`;

/** The same where there is little room: the reader knows their own. */
export const shortAskedLine = (request: ClientRequest, readerId: string, now: Date): string =>
  request.askedBy.id === readerId
    ? dayWords(request.askedAt, now)
    : askedLine(request, readerId, now);

const DOING: Partial<Record<ClientRequest["status"], string>> = {
  under_review: "is checking it",
  clarification_requested: "asked you something",
  accepted: "is seeing to it",
};

/** Under a title at a desk: who asked and when, then who has it, while someone does. */
export function requestLine(request: ClientRequest, readerId: string, now: Date): string {
  const asked = askedLine(request, readerId, now);
  const doing = DOING[request.status];
  if (!request.takenBy || !doing) return asked;
  return `${asked}. ${firstWord(request.takenBy.name)} ${doing}`;
}

const TOPICS = { hotel: "The hotel", guests: "Guests", money: "Money" } as const;

/** What it is about: a function by its name, "Guests"; null when they named nothing. */
export const aboutWords = ({
  topic,
  function: fn,
}: Pick<ClientRequest, "topic" | "function">): string | null =>
  fn?.name ?? (topic ? TOPICS[topic] : null);

/** "Request 31, Sangeet". */
export function requestNumber(request: ClientRequest): string {
  const about = aboutWords(request);
  return `Request ${request.number}${about ? `, ${about}` : ""}`;
}

/** Its drawing, and the colour of its page: the function's own, or the deep peacock with papers on it. */
export function requestLook({
  topic,
  function: fn,
}: Pick<ClientRequest, "topic" | "function">): Pick<FunctionLook, "tone"> & {
  readonly scene: SceneName;
} {
  if (fn) return functionLook({ key: fn.typeKey });
  return { tone: "peacock", scene: topic === "hotel" ? "haveli" : "invite" };
}

type Line = Pick<ClientRequestMessage, "author" | "createdAt">;

/** Under a bubble: "You, 5 Nov", "Ritu, today". */
export const lineMeta = ({ author, createdAt }: Line, readerId: string, now: Date): string =>
  `${nameFor(author, readerId)}, ${dayWords(createdAt, now)}`;

/** What a screen reader says before it. */
export const spokenLine = ({ author }: Pick<Line, "author">, readerId: string): string =>
  `${nameFor(author, readerId)} said`;
