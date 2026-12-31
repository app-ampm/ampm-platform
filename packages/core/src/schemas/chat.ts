import { z } from "zod";

import { isoDateTime, page, storableText, uuid } from "./common.js";

/*
 * Live chat (Q20, data-model §18a module Q, D-220): a conversation is a light thread for immediate help
 * between a client account and AMPM; anything formal becomes a tracked request instead. Every field is
 * CLIENT class (field-matrix `conversations`, `messages`), so one view serves both sides. Who reaches a
 * conversation is the permission matrix's: the client their own account's, staff by §5.9 row 259.
 */

export const conversationStatus = z.enum(["open", "waiting_on_client", "closed"]);
export type ConversationStatus = z.infer<typeof conversationStatus>;

/**
 * What a conversation is about, for the matrix's subject-limited grants: Hotel handles `hotel`
 * conversations (a hotel or a hotel enquiry), Guest Relations `guest` ones; `general` ones go to the
 * roles that handle every conversation (Super Admin, Sales).
 */
export const conversationTopic = z.enum(["general", "hotel", "guest"]);
export type ConversationTopic = z.infer<typeof conversationTopic>;

export const messageSenderType = z.enum(["client", "staff", "system"]);
export type MessageSenderType = z.infer<typeof messageSenderType>;

/** One message as either side reads it; `mine` is whether the reader's side sent it. */
export const chatMessageView = z
  .object({
    id: uuid,
    conversationId: uuid,
    senderType: messageSenderType,
    /** The sender's name; null for a system message. */
    senderName: z.string().nullable(),
    mine: z.boolean(),
    body: z.string(),
    /** When the other side read it (read receipts per side). */
    readAt: isoDateTime.nullable(),
    createdAt: isoDateTime,
  })
  .strict();
export type ChatMessageView = z.infer<typeof chatMessageView>;

export const chatMessagePage = page(chatMessageView);
export type ChatMessagePage = z.infer<typeof chatMessagePage>;

/** The last message, as a conversation list previews it. */
const lastMessage = z
  .object({ senderType: messageSenderType, body: z.string(), createdAt: isoDateTime })
  .strict();

/** A conversation as a list row and a thread header show it. */
export const conversationView = z
  .object({
    id: uuid,
    accountId: uuid,
    accountName: z.string(),
    projectId: uuid.nullable(),
    topic: conversationTopic,
    hotelId: uuid.nullable(),
    hotelEnquiryId: uuid.nullable(),
    subject: z.string(),
    status: conversationStatus,
    assignee: z.object({ id: uuid, name: z.string() }).strict().nullable(),
    lastMessage: lastMessage.nullable(),
    lastMessageAt: isoDateTime,
    /** Messages from the other side the reader has not read. */
    unreadCount: z.number().int().min(0),
    closedAt: isoDateTime.nullable(),
    createdAt: isoDateTime,
  })
  .strict();
export type ConversationView = z.infer<typeof conversationView>;

export const conversationPage = page(conversationView);
export type ConversationPage = z.infer<typeof conversationPage>;

const messageBody = storableText().min(1).max(4000);

/**
 * What a conversation is about, when it is about hotels: one hotel, one enquiry, or a destination the
 * client wants help choosing in (CP-07 "help me choose", W5 slice 5c). At most one of the three.
 */
const about = {
  hotelId: uuid.optional(),
  hotelEnquiryId: uuid.optional(),
  destinationId: uuid.optional(),
};
const oneSubject = (request: {
  hotelId?: string | undefined;
  hotelEnquiryId?: string | undefined;
  destinationId?: string | undefined;
}) =>
  [request.hotelId, request.hotelEnquiryId, request.destinationId].filter((id) => id !== undefined)
    .length <= 1;
const ONE_SUBJECT = {
  message: "A conversation is about one hotel, one enquiry or one destination",
  path: ["hotelEnquiryId"],
};

/**
 * Open a conversation with its first message: a client for their own account (CP-42), so they never
 * name one; staff with the account they write to (TW-98), so they always do (the API refuses either
 * mismatch). About a hotel when opened from a hotel or a hotel enquiry. `projectId` says which wedding it is
 * about, for a family with more than one: the server works out any other (D-315).
 */
export const conversationCreate = z
  .object({
    accountId: uuid.optional(),
    subject: storableText().min(1).max(255),
    body: messageBody,
    projectId: uuid.optional(),
    ...about,
  })
  .strict()
  .refine(oneSubject, ONE_SUBJECT);
export type ConversationCreate = z.infer<typeof conversationCreate>;

export const chatMessageSend = z.object({ body: messageBody }).strict();
export type ChatMessageSend = z.infer<typeof chatMessageSend>;

/** Assign a conversation to a staff member, or clear it (null). */
export const conversationAssign = z.object({ assignedUserId: uuid.nullable() }).strict();
export type ConversationAssign = z.infer<typeof conversationAssign>;

/**
 * The conversation list's filters: `active` (the default) is everything not closed; staff may also
 * narrow to theirs (`me`), the unassigned (`none`), or one colleague's. `q` finds a client by their name, or a
 * conversation by what it is about.
 */
export const conversationListQuery = z
  .object({
    status: z.enum(["active", "open", "waiting_on_client", "closed", "all"]).default("active"),
    assignee: z.union([z.literal("me"), z.literal("none"), uuid]).optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().min(1).max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .strict();
export type ConversationListQuery = z.infer<typeof conversationListQuery>;

export const chatMessageQuery = z
  .object({
    cursor: uuid.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
export type ChatMessageQuery = z.infer<typeof chatMessageQuery>;

/** The staff a conversation can be handed to: those whose grants reach it (TW-98 assign). */
export const chatAssigneeList = z
  .object({ items: z.array(z.object({ id: uuid, name: z.string() }).strict()) })
  .strict();
export type ChatAssigneeList = z.infer<typeof chatAssigneeList>;

/** How many of a conversation's messages a read receipt marked. */
export const chatReadResult = z.object({ marked: z.number().int().min(0) }).strict();
export type ChatReadResult = z.infer<typeof chatReadResult>;

/** What the reader has not read yet, for the badges (CP-42): conversations with any, and messages in all. */
export const chatUnreadCount = z
  .object({ conversations: z.number().int().min(0), messages: z.number().int().min(0) })
  .strict();
export type ChatUnreadCount = z.infer<typeof chatUnreadCount>;
