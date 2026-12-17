import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";

/*
 * Live chat's real-time channel (Q20, W4 slice 4b, D-221): a Socket.IO namespace on the API with Redis
 * as the bus between instances. The socket carries what changed, not the record of it: messages are
 * sent, read and closed over REST (D-220), which audits, validates and answers; the socket tells the
 * other side at once. Every event a socket sends is checked again for its principal and reach.
 */

/** The Socket.IO namespace of live chat, on the API's own origin and path. */
export const CHAT_SOCKET_NAMESPACE = "/chat";

/** The events, by direction: the app sends join, leave and typing; the API sends the rest. */
export const CHAT_SOCKET_EVENTS = {
  /** App → API: follow one conversation (its messages, typing and read receipts). */
  join: "chat:join",
  /** App → API: stop following it. */
  leave: "chat:leave",
  /** Both ways: someone is typing in a conversation followed. */
  typing: "chat:typing",
  /** API → app: a new message in a conversation followed, as the reader's side sees it. */
  message: "chat:message",
  /** API → app: the other side read the messages of a conversation followed. */
  read: "chat:read",
  /** API → app: a conversation the reader reaches changed (a message, a close, an assignment). */
  conversation: "chat:conversation",
} as const;

export const chatSide = z.enum(["client", "staff"]);
export type ChatSide = z.infer<typeof chatSide>;

/** What the app sends to join, leave or type in a conversation. */
export const chatRoomRequest = z.object({ conversationId: uuid }).strict();
export type ChatRoomRequest = z.infer<typeof chatRoomRequest>;

/** Someone on the other side is typing. */
export const chatTypingNotice = z
  .object({ conversationId: uuid, side: chatSide, name: z.string().nullable() })
  .strict();
export type ChatTypingNotice = z.infer<typeof chatTypingNotice>;

/** The other side read the conversation's messages up to now. */
export const chatReadNotice = z
  .object({ conversationId: uuid, side: chatSide, readAt: isoDateTime })
  .strict();
export type ChatReadNotice = z.infer<typeof chatReadNotice>;

/** A conversation the reader reaches changed: refetch it and the lists. Carries no content. */
export const chatConversationNotice = z.object({ conversationId: uuid }).strict();
export type ChatConversationNotice = z.infer<typeof chatConversationNotice>;

/** The API's answer to join, leave and typing: done, or why not (the REST error codes). */
export const chatSocketAck = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }).strict(),
  z
    .object({ ok: z.literal(false), error: z.object({ code: z.string(), message: z.string() }) })
    .strict(),
]);
export type ChatSocketAck = z.infer<typeof chatSocketAck>;
