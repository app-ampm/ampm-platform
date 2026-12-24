import { z } from "zod";

import { MAX_BUDGET_AMOUNT } from "./budget";
import {
  ABOUT_ONE_THING,
  clientRequest,
  clientRequestAbout,
  clientRequestPerson,
  clientRequestStatus,
  clientRequestWords,
  isAboutOneThing,
} from "./client-requests";
import { cursorQuery, isoDateTime, money, page, storableText, uuid } from "./common";
import { requestType } from "./identity";

/*
 * Contracts for a family's requests as AMPM's team works on them (TW-42, phase 2 slices 2d and 2e): the queue,
 * the page to answer on, who has one, what the team writes to the family and what it keeps to itself, and the
 * two ways a request begins with the team: written down for the family, or made of their message in the chat.
 * What only the team reads never goes in a family's own contracts (`./client-requests`).
 */

/** One request as the team's queue shows it. */
export const staffClientRequest = clientRequest.extend({
  wedding: clientRequestPerson.extend({ code: z.string() }),
  /** Who at AMPM wrote it down for the family; null when they asked in the app themselves. */
  writtenBy: clientRequestPerson.nullable(),
});
export type StaffClientRequest = z.infer<typeof staffClientRequest>;

/** Where the team may move a request it has. It is taken by a route of its own, and only its family takes it back. */
export const clientRequestMove = clientRequestStatus.exclude(["submitted", "withdrawn"]);
export type ClientRequestMove = z.infer<typeof clientRequestMove>;

/** What this reader may do with a request as it now stands; the server decides again when they do it. */
export const clientRequestRights = z.object({
  /** Take it on, or over from whoever has it. */
  canTake: z.boolean(),
  /** Give it to somebody else. */
  canGive: z.boolean(),
  /** Say better what it is called, what kind it is and what it is about. */
  canCorrect: z.boolean(),
  /** Write to the family without moving it. */
  canWrite: z.boolean(),
  /** Say what a change would cost the family, and on which line of its budget. */
  canCost: z.boolean(),
  /** Where they may move it. */
  moves: z.array(clientRequestMove),
});
export type ClientRequestRights = z.infer<typeof clientRequestRights>;

/**
 * What a change would do to the family's budget (AC-29.2, D-327): so much more, or less, on one line of it, and
 * how much that is of the line and of the whole.
 */
export const clientRequestCost = z.object({
  line: z.object({ id: uuid, title: z.string() }),
  /** Below zero when it saves them money. */
  amount: money,
  /** Of the line, to one decimal; null while they have agreed to no amount for it. */
  ofLine: z.number().nullable(),
  /** Of the whole budget; null while there is none. */
  ofTotal: z.number().nullable(),
  /** Saying yes has everyone it touches look again. */
  isLarge: z.boolean(),
  /** Only a Super Admin may say yes to it. */
  needsSuperAdmin: z.boolean(),
});
export type ClientRequestCost = z.infer<typeof clientRequestCost>;

/** One request in full, for the team. */
export const staffClientRequestDetail = staffClientRequest.extend({
  /** What they asked, in their own words. */
  description: z.string(),
  /** Who at AMPM answered, and when; null until someone has. */
  respondedBy: clientRequestPerson.nullable(),
  respondedAt: isoDateTime.nullable(),
  /** Null until someone has said, and for a reader who does not read the whole budget. */
  cost: clientRequestCost.nullable(),
  can: clientRequestRights,
});
export type StaffClientRequestDetail = z.infer<typeof staffClientRequestDetail>;

/**
 * The queue's views: what waits on AMPM (the longest first), the reader's own of all that is not finished, what
 * waits on the family, the changes AMPM said yes to and has still to make, and what is settled (the latest first).
 */
export const staffRequestView = z.enum(["to_answer", "yours", "with_family", "to_do", "settled"]);
export type StaffRequestView = z.infer<typeof staffRequestView>;

export const staffClientRequestList = page(staffClientRequest);
export type StaffClientRequestList = z.infer<typeof staffClientRequestList>;

export const staffClientRequestListQuery = cursorQuery
  .extend({
    cursor: uuid.optional(),
    view: staffRequestView.default("to_answer"),
    projectId: uuid.optional(),
    /** Part of what it is called or says, or of the wedding's name. */
    search: storableText().min(1).max(100).optional(),
  })
  .strict();
export type StaffClientRequestListQuery = z.infer<typeof staffClientRequestListQuery>;
export type StaffClientRequestListInput = z.input<typeof staffClientRequestListQuery>;

const count = z.number().int().nonnegative();

/** How many requests stand where, among those the reader reaches. */
export const staffClientRequestCounts = z.object({
  /** Nobody at AMPM has them yet. */
  new: count,
  /** Somebody has them and AMPM still has to answer. */
  checking: count,
  /** AMPM asked back. */
  withFamily: count,
  /** AMPM said yes to them and has still to make them. */
  toDo: count,
  settled: count,
  /** The reader's own that are not finished, wherever they stand. */
  yours: count,
  /** What waits for this reader to act: the new ones they may take, and their own that AMPM has to answer. */
  forYou: count,
});
export type StaffClientRequestCounts = z.infer<typeof staffClientRequestCounts>;

export const staffClientRequestCountsQuery = z.object({ projectId: uuid.optional() }).strict();
export type StaffClientRequestCountsQuery = z.infer<typeof staffClientRequestCountsQuery>;

/** The moves a family has to be told the words of. */
const SAID: ReadonlySet<ClientRequestMove> = new Set([
  "clarification_requested",
  "answered",
  "accepted",
  "rejected",
]);

const ASKS: Partial<Record<ClientRequestMove, string>> = {
  clarification_requested: "Write what you need to know",
  rejected: "Say why it can’t be done",
};

/**
 * What to ask someone who moves a request there without a word to the family; null where none is needed.
 *
 * @example
 * wordsAskedFor("rejected"); // "Say why it can’t be done"
 */
export function wordsAskedFor(status: ClientRequestMove): string | null {
  return SAID.has(status) ? (ASKS[status] ?? "Write the answer") : null;
}

/** Move a request, with the words the family reads in its thread. */
export const clientRequestMoveRequest = z
  .object({ status: clientRequestMove, message: clientRequestWords.optional() })
  .strict()
  .superRefine(({ status, message }, ctx) => {
    const ask = message === undefined ? wordsAskedFor(status) : null;
    if (ask !== null) ctx.addIssue({ code: "custom", path: ["message"], message: ask });
  });
export type ClientRequestMoveRequest = z.infer<typeof clientRequestMoveRequest>;

/** Say what a change would cost on one line of the budget, or that it costs nothing after all. */
export const clientRequestCostRequest = z
  .object({
    cost: z
      .object({
        lineId: uuid,
        amount: money.refine(
          ({ minor }) => minor !== 0 && Math.abs(minor) <= MAX_BUDGET_AMOUNT,
          "Enter how much more or less it is",
        ),
      })
      .strict()
      .nullable(),
  })
  .strict();
export type ClientRequestCostRequest = z.infer<typeof clientRequestCostRequest>;

/** Give a request to somebody of the team who can open it. */
export const clientRequestGive = z.object({ userId: uuid }).strict();
export type ClientRequestGive = z.infer<typeof clientRequestGive>;

/** Who a request can be given to, those on its wedding first. */
export const clientRequestPeople = z.object({
  items: z.array(clientRequestPerson.extend({ isOnTeam: z.boolean() })),
});
export type ClientRequestPeople = z.infer<typeof clientRequestPeople>;

/** What a request is called, its kind and what it is about, put right by the team. Their words stay theirs. */
export const clientRequestCorrect = z
  .object({ title: storableText().min(1).max(255), requestType, ...clientRequestAbout })
  .strict()
  .refine(isAboutOneThing, ABOUT_ONE_THING);
export type ClientRequestCorrect = z.infer<typeof clientRequestCorrect>;
export type ClientRequestCorrectInput = z.input<typeof clientRequestCorrect>;

/** Write down what one of the family asked for on a call or in person. It is theirs, as if they had sent it. */
export const clientRequestWriteDown = z
  .object({
    projectId: uuid,
    askedByUserId: uuid,
    requestType,
    ...clientRequestAbout,
    description: clientRequestWords,
  })
  .strict()
  .refine(isAboutOneThing, ABOUT_ONE_THING);
export type ClientRequestWriteDown = z.infer<typeof clientRequestWriteDown>;
export type ClientRequestWriteDownInput = z.input<typeof clientRequestWriteDown>;

/** Those of a wedding's family a request can be written down for: the ones who can sign in and read it. */
export const clientRequestAskers = z.object({ items: z.array(clientRequestPerson) });
export type ClientRequestAskers = z.infer<typeof clientRequestAskers>;

/** One note of the team's own on a request, which no family ever reads. */
export const clientRequestNote = z.object({
  id: uuid,
  body: z.string(),
  author: clientRequestPerson,
  createdAt: isoDateTime,
});
export type ClientRequestNote = z.infer<typeof clientRequestNote>;

export const clientRequestNotePage = page(clientRequestNote);
export type ClientRequestNotePage = z.infer<typeof clientRequestNotePage>;

export const clientRequestNoteCreate = z.object({ body: clientRequestWords }).strict();
export type ClientRequestNoteCreate = z.infer<typeof clientRequestNoteCreate>;

/**
 * Make a tracked request of a message a client sent in the chat (AC-37.2). Their message is what was asked, so
 * nobody writes it again. `projectId` is for a client with more than one wedding whose chat names none.
 */
export const conversationRequestCreate = z
  .object({ messageId: uuid, projectId: uuid.optional(), requestType, ...clientRequestAbout })
  .strict()
  .refine(isAboutOneThing, ABOUT_ONE_THING);
export type ConversationRequestCreate = z.infer<typeof conversationRequestCreate>;
export type ConversationRequestCreateInput = z.input<typeof conversationRequestCreate>;

/** A request made of one of a chat's messages, for the way there from the chat. */
export const conversationRequest = z.object({
  id: uuid,
  messageId: uuid,
  number: z.number().int().positive(),
  title: z.string(),
  status: clientRequestStatus,
});
export type ConversationRequest = z.infer<typeof conversationRequest>;

/** The requests made of a chat's messages that its reader may open, the latest first. */
export const conversationRequestList = z.object({ items: z.array(conversationRequest) });
export type ConversationRequestList = z.infer<typeof conversationRequestList>;

/** The weddings a chat's request may be for: the client's own that still take one, the chat's when it names one. */
export const conversationWeddingList = z.object({ items: z.array(clientRequestPerson) });
export type ConversationWeddingList = z.infer<typeof conversationWeddingList>;
