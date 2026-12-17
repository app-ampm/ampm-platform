import type { ChatMessageView, ChatSide, ConversationView, MessageSenderType } from "@ampm/core";

import type { ConversationRow, MessageRow } from "./chat.repository.js";

/** Which side of the conversation a reader is on. */
export type { ChatSide } from "@ampm/core";

/** The senders whose messages a side has to read: the other side's, and AMPM's system notes for clients. */
export function unreadFrom(side: ChatSide): MessageSenderType[] {
  return side === "client" ? ["staff", "system"] : ["client"];
}

/** A conversation as either side lists it, with the reader's unread count. */
export function toConversationView(row: ConversationRow, unread: number): ConversationView {
  const [last] = row.messages;
  return {
    id: row.id,
    accountId: row.accountId,
    accountName: row.account.name,
    projectId: row.projectId,
    topic: row.topic,
    hotelId: row.hotelId,
    hotelEnquiryId: row.hotelEnquiryId,
    subject: row.subject,
    status: row.status,
    assignee: row.assignee,
    lastMessage: last
      ? { senderType: last.senderType, body: last.body, createdAt: last.createdAt.toISOString() }
      : null,
    lastMessageAt: row.lastMessageAt.toISOString(),
    unreadCount: unread,
    closedAt: row.closedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** A message as the reader's side sees it: `mine` when their side sent it. */
export function toMessageView(row: MessageRow, side: ChatSide): ChatMessageView {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderType: row.senderType,
    senderName: row.senderType === "system" ? null : (row.sender?.name ?? null),
    mine: row.senderType === side,
    body: row.body,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
