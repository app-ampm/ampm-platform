import { z } from "zod";

import { cursorQuery, isoDateTime, page, storableText, uuid } from "./common";
import { requestType } from "./identity";

/*
 * Contracts for what a wedding's family asks of AMPM (module I, phase 2 slice 2d): a question, a change or
 * help, with one thread between the two sides (CP-36, CP-37). Every field a family reads is CLIENT class. The
 * words of an answer are a line of the thread, not a field beside it.
 */

/** Where a request stands (permission-matrix §7, "Client request"). */
export const clientRequestStatus = z.enum([
  "submitted",
  "under_review",
  "clarification_requested",
  "answered",
  "accepted",
  "rejected",
  "implemented",
  "closed",
  "withdrawn",
]);
export type ClientRequestStatus = z.infer<typeof clientRequestStatus>;

/** What it is about, when that is not one of the wedding's functions. The team is told apart by it: Hotels reach `hotel`. */
export const clientRequestTopic = z.enum(["hotel", "guests", "money"]);
export type ClientRequestTopic = z.infer<typeof clientRequestTopic>;

/** What AMPM said in the end. One that is done or closed keeps it. */
export const clientRequestOutcome = z.enum(["answered", "accepted", "rejected"]);
export type ClientRequestOutcome = z.infer<typeof clientRequestOutcome>;

/** Somebody a request names, on either side. */
export const clientRequestPerson = z.object({ id: uuid, name: z.string() });
const person = clientRequestPerson;

/** One request as its family's list shows it (CP-36). */
export const clientRequest = z.object({
  id: uuid,
  /** Its place among the wedding's requests, from 1: "Request 31". */
  number: z.number().int().positive(),
  requestType,
  status: clientRequestStatus,
  /** Null until AMPM has said, and again when the family writes back. */
  outcome: clientRequestOutcome.nullable(),
  title: z.string(),
  /** Null when it is about a function, or about nothing in particular. */
  topic: clientRequestTopic.nullable(),
  /** The one of the wedding's functions it is about. */
  function: person.extend({ typeKey: z.string() }).nullable(),
  wedding: person,
  /** Which of the family asked. */
  askedBy: person,
  askedAt: isoDateTime,
  /** Whether AMPM wrote it down for them, from the chat or a call. The family never reads who did. */
  isWrittenByAmpm: z.boolean(),
  /** Whether it began as a message of theirs in the chat. */
  isFromChat: z.boolean(),
  /** Who at AMPM has it; null until someone takes it. */
  takenBy: person.nullable(),
  /** When it came to stand where it does. */
  statusSince: isoDateTime,
});
export type ClientRequest = z.infer<typeof clientRequest>;

export const clientRequestList = page(clientRequest);
export type ClientRequestList = z.infer<typeof clientRequestList>;

/** One request in full (CP-37), and what its reader may do with it now. */
export const clientRequestDetail = clientRequest.extend({
  /** What they asked, in their own words. */
  description: z.string(),
  /** Whether they may write in it: either of the family, until it is settled for good. */
  canReply: z.boolean(),
  /** Whether they may take it back: whoever asked, until it is settled for good. */
  canWithdraw: z.boolean(),
});
export type ClientRequestDetail = z.infer<typeof clientRequestDetail>;

/** How many of a family's requests AMPM still works on, and how many of those wait for the family to write back. */
export const clientRequestCounts = z.object({
  open: z.number().int().nonnegative(),
  needReply: z.number().int().nonnegative(),
});
export type ClientRequestCounts = z.infer<typeof clientRequestCounts>;

/** `open` is what AMPM still has to answer, the ones it waits on the family for first; `settled` is the rest. */
export const clientRequestState = z.enum(["open", "settled"]);
export type ClientRequestState = z.infer<typeof clientRequestState>;

export const clientRequestListQuery = cursorQuery
  .extend({
    cursor: uuid.optional(),
    state: clientRequestState.default("open"),
    projectId: uuid.optional(),
  })
  .strict();
export type ClientRequestListQuery = z.infer<typeof clientRequestListQuery>;
export type ClientRequestListInput = z.input<typeof clientRequestListQuery>;

/** The longest thing either side may write at once. */
export const CLIENT_REQUEST_TEXT_MAX = 5_000;

/** What either side writes in a request. */
export const clientRequestWords = storableText().min(1).max(CLIENT_REQUEST_TEXT_MAX);

/** What a request is about, as it is written: one of the wedding's functions, a topic, or nothing in particular. */
export const clientRequestAbout = {
  topic: clientRequestTopic.nullable().default(null),
  functionId: uuid.nullable().default(null),
} as const;

/** Whether it names one thing at most. */
export const isAboutOneThing = ({
  topic,
  functionId,
}: {
  readonly topic: ClientRequestTopic | null;
  readonly functionId: string | null;
}): boolean => topic === null || functionId === null;

export const ABOUT_ONE_THING = { path: ["topic"], message: "Choose one thing it is about" };

/** Ask AMPM for something (CP-36). Only the words and the kind must be given. */
export const clientRequestCreate = z
  .object({ projectId: uuid, requestType, ...clientRequestAbout, description: clientRequestWords })
  .strict()
  .refine(isAboutOneThing, ABOUT_ONE_THING);
export type ClientRequestCreate = z.infer<typeof clientRequestCreate>;
/** The same as a form sends it: what has a default may be left out. */
export type ClientRequestCreateInput = z.input<typeof clientRequestCreate>;

/** One line of a request's thread, as both sides read it. */
export const clientRequestMessage = z.object({
  id: uuid,
  body: z.string(),
  author: person.extend({ side: z.enum(["client", "ampm"]) }),
  createdAt: isoDateTime,
});
export type ClientRequestMessage = z.infer<typeof clientRequestMessage>;

/** The thread, oldest first. What was asked is not in it: it is the request's own `description`. */
export const clientRequestMessagePage = page(clientRequestMessage);
export type ClientRequestMessagePage = z.infer<typeof clientRequestMessagePage>;

export const clientRequestMessageListQuery = cursorQuery
  .extend({ cursor: uuid.optional() })
  .strict();
export type ClientRequestMessageListQuery = z.infer<typeof clientRequestMessageListQuery>;

/** Write back to AMPM. A request that waited for the family, or was answered, goes back to be checked. */
export const clientRequestReply = z.object({ body: clientRequestWords }).strict();
export type ClientRequestReply = z.infer<typeof clientRequestReply>;
