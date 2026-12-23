import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type {
  ConversationStatus,
  ConversationTopic,
  MessageSenderType,
  Prisma,
} from "../../generated/prisma/client.js";
import { afterCursor, type ConversationCursor } from "./chat-cursor.js";

const CONVERSATION_SELECT = {
  id: true,
  accountId: true,
  projectId: true,
  topic: true,
  hotelId: true,
  hotelEnquiryId: true,
  subject: true,
  status: true,
  lastMessageAt: true,
  closedAt: true,
  createdAt: true,
  account: { select: { name: true } },
  assignee: { select: { id: true, name: true } },
  messages: {
    where: { deletedAt: null },
    orderBy: { id: "desc" },
    take: 1,
    select: { senderType: true, body: true, createdAt: true },
  },
} as const;

export type ConversationRow = Prisma.ConversationGetPayload<{ select: typeof CONVERSATION_SELECT }>;

const MESSAGE_SELECT = {
  id: true,
  conversationId: true,
  senderType: true,
  senderId: true,
  body: true,
  readAt: true,
  createdAt: true,
  sender: { select: { name: true } },
} as const;

export type MessageRow = Prisma.MessageGetPayload<{ select: typeof MESSAGE_SELECT }>;

/** A new conversation's columns (its first message is written with it). */
export interface NewConversation {
  readonly accountId: string;
  readonly topic: ConversationTopic;
  readonly hotelId: string | null;
  readonly hotelEnquiryId: string | null;
  readonly subject: string;
  readonly status: ConversationStatus;
}

/** One message as written: who sent it and what it says. */
export interface NewMessage {
  readonly senderType: MessageSenderType;
  /** Null for AMPM's own note in the thread (`system`). */
  readonly senderId: string | null;
  readonly body: string;
}

/**
 * Live chat's tables (module Q, D-220). Every read takes the caller's reach as a filter (the account
 * for a client, the matrix's reach for staff) and leaves soft-deleted rows out, so nothing reads past
 * it; the service decides the reach.
 */
@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A page of conversations, latest message first, one more than asked to tell if there is a next. */
  async list(where: Prisma.ConversationWhereInput, limit: number, cursor?: ConversationCursor) {
    return this.prisma.conversation.findMany({
      where: { AND: [where, { deletedAt: null }, cursor ? afterCursor(cursor) : {}] },
      orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      select: CONVERSATION_SELECT,
    });
  }

  async find(id: string, where: Prisma.ConversationWhereInput): Promise<ConversationRow | null> {
    return this.prisma.conversation.findFirst({
      where: { AND: [where, { id, deletedAt: null }] },
      select: CONVERSATION_SELECT,
    });
  }

  /** Unread messages per conversation for a reader: those the other side sent and nobody read. */
  async unread(ids: string[], from: MessageSenderType[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const counts = await this.prisma.message.groupBy({
      by: ["conversationId"],
      where: {
        conversationId: { in: ids },
        senderType: { in: from },
        readAt: null,
        deletedAt: null,
      },
      _count: { _all: true },
    });
    return new Map(counts.map((row) => [row.conversationId, row._count._all]));
  }

  /** Unread messages per conversation across the reader's reach (the badges): only those with any. */
  async unreadAcross(
    where: Prisma.ConversationWhereInput,
    from: MessageSenderType[],
  ): Promise<number[]> {
    const counts = await this.prisma.message.groupBy({
      by: ["conversationId"],
      where: {
        senderType: { in: from },
        readAt: null,
        deletedAt: null,
        conversation: { AND: [where, { deletedAt: null }] },
      },
      _count: { _all: true },
    });
    return counts.map((row) => row._count._all);
  }

  /** Whether the conversation holds another unread message from AMPM besides this one. */
  async hasOtherUnread(
    conversationId: string,
    messageId: string,
    from: MessageSenderType[],
  ): Promise<boolean> {
    const other = await this.prisma.message.findFirst({
      where: {
        conversationId,
        id: { not: messageId },
        senderType: { in: from },
        readAt: null,
        deletedAt: null,
      },
      select: { id: true },
    });
    return other !== null;
  }

  /** A page of a conversation's messages, newest first (uuid v7 ids are time-ordered). */
  async messages(conversationId: string, limit: number, before?: string): Promise<MessageRow[]> {
    return this.prisma.message.findMany({
      where: { conversationId, deletedAt: null, ...(before ? { id: { lt: before } } : {}) },
      orderBy: { id: "desc" },
      take: limit + 1,
      select: MESSAGE_SELECT,
    });
  }

  async create(
    data: NewConversation,
    first: NewMessage,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const conversation = await tx.conversation.create({
      data: {
        ...data,
        createdBy: first.senderId,
        messages: { create: { ...first, createdBy: first.senderId } },
      },
      select: { id: true },
    });
    return conversation.id;
  }

  /** Add a message and move the conversation on: its status, its latest time, reopened unless it stays closed. */
  async addMessage(
    conversationId: string,
    message: NewMessage,
    status: ConversationStatus,
    tx: Prisma.TransactionClient,
  ): Promise<MessageRow> {
    const row = await tx.message.create({
      data: { conversationId, ...message, createdBy: message.senderId },
      select: MESSAGE_SELECT,
    });
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        status,
        lastMessageAt: row.createdAt,
        ...(status === "closed" ? {} : { closedAt: null }),
        updatedBy: message.senderId,
      },
    });
    return row;
  }

  /** Who sent a client message in this conversation (its client user); null for any other message. */
  async clientSender(conversationId: string, messageId: string): Promise<string | null> {
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId, senderType: "client", deletedAt: null },
      select: { senderId: true },
    });
    return message?.senderId ?? null;
  }

  /** What a client wrote in this conversation, and whether it is a request already; null for any other message. */
  async clientMessage(
    conversationId: string,
    messageId: string,
  ): Promise<{ senderId: string; body: string; clientRequestId: string | null } | null> {
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId, senderType: "client", deletedAt: null },
      select: { senderId: true, body: true, clientRequestId: true },
    });
    if (!message?.senderId) return null;
    return { ...message, senderId: message.senderId };
  }

  /** The messages of a conversation that became tracked requests. */
  async requestLinks(conversationId: string): Promise<{ id: string; clientRequestId: string }[]> {
    const rows = await this.prisma.message.findMany({
      where: { conversationId, clientRequestId: { not: null }, deletedAt: null },
      select: { id: true, clientRequestId: true },
    });
    return rows.flatMap(({ id, clientRequestId }) =>
      clientRequestId === null ? [] : [{ id, clientRequestId }],
    );
  }

  /** Ties a message to the request made of it; false when it is tied to one already. */
  async tieRequest(
    messageId: string,
    clientRequestId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.message.updateMany({
      where: { id: messageId, clientRequestId: null, deletedAt: null },
      data: { clientRequestId, updatedBy: actorId },
    });
    return count === 1;
  }

  /** Mark read what the other side sent; the count of messages marked. */
  async markRead(conversationId: string, from: MessageSenderType[], at: Date): Promise<number> {
    const marked = await this.prisma.message.updateMany({
      where: { conversationId, senderType: { in: from }, readAt: null, deletedAt: null },
      data: { readAt: at },
    });
    return marked.count;
  }

  async update(
    id: string,
    data: Prisma.ConversationUncheckedUpdateInput,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.conversation.update({ where: { id }, data });
  }

  /** The account a hotel enquiry belongs to, so a conversation about it stays with its account. */
  async enquiryAccount(
    enquiryId: string,
  ): Promise<{ accountId: string; hotelId: string; projectId: string | null } | null> {
    return this.prisma.hotelEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
      select: { accountId: true, hotelId: true, projectId: true },
    });
  }

  async hotelExists(hotelId: string): Promise<boolean> {
    return (await this.prisma.hotel.count({ where: { id: hotelId, deletedAt: null } })) > 0;
  }

  /** A live destination, for a "help me choose" conversation about one (W5 slice 5c). */
  async destinationExists(destinationId: string): Promise<boolean> {
    const where = { id: destinationId, status: "active" as const, deletedAt: null };
    return (await this.prisma.destination.count({ where })) > 0;
  }

  async accountExists(accountId: string): Promise<boolean> {
    return (
      (await this.prisma.clientAccount.count({ where: { id: accountId, deletedAt: null } })) > 0
    );
  }
}
