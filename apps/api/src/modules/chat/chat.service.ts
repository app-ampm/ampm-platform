import { Injectable } from "@nestjs/common";
import type {
  ChatMessagePage,
  ChatMessageQuery,
  ChatReadResult,
  ChatUnreadCount,
  ConversationListQuery,
  ConversationPage,
  ConversationView,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { ChatAccess } from "./chat-access.js";
import { ChatEvents } from "./chat-events.js";
import { decodeConversationCursor, encodeConversationCursor } from "./chat-cursor.js";
import { ChatRepository, type ConversationRow } from "./chat.repository.js";
import { toConversationView, toMessageView, unreadFrom, type ChatSide } from "./chat.view.js";

/** The status filter as a where clause; `active` is everything not closed. */
function statusFilter(status: ConversationListQuery["status"]): Prisma.ConversationWhereInput {
  if (status === "all") return {};
  if (status === "active") return { status: { not: "closed" } };
  return { status };
}

/** Staff narrow to their own, the unassigned, or one colleague's; clients see AMPM's side as one. */
function assigneeFilter(
  principal: Principal,
  assignee: ConversationListQuery["assignee"],
): Prisma.ConversationWhereInput {
  if (principal.type !== "staff" || assignee === undefined) return {};
  if (assignee === "me") return { assignedUserId: principal.userId };
  if (assignee === "none") return { assignedUserId: null };
  return { assignedUserId: assignee };
}

/** The words are in the client's name, the couple's, or in what the conversation is about. */
function named(words: string): Prisma.ConversationWhereInput {
  const like = { contains: words, mode: "insensitive" } as const;
  return {
    OR: [{ account: { OR: [{ name: like }, { coupleNames: like }] } }, { subject: like }],
  };
}

/**
 * Live chat, the reads (Q20, D-220): the conversations a principal reaches with their unread counts,
 * one conversation, its message history newest first, and the read receipt that marks the other
 * side's messages read. CP-42 (the client) and TW-98 (staff) share these routes; the reach differs.
 */
@Injectable()
export class ChatService {
  constructor(
    private readonly access: ChatAccess,
    private readonly chat: ChatRepository,
    private readonly events: ChatEvents,
  ) {}

  async list(principal: Principal, query: ConversationListQuery): Promise<ConversationPage> {
    const side = this.access.side(principal);
    const reach = await this.access.reach(principal, "read");
    const where = {
      AND: [
        reach,
        statusFilter(query.status),
        assigneeFilter(principal, query.assignee),
        query.q ? named(query.q) : {},
      ],
    };
    const cursor = query.cursor ? decodeConversationCursor(query.cursor) : undefined;
    const rows = await this.chat.list(where, query.limit, cursor);
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    return {
      items: await this.views(page, side),
      nextCursor:
        rows.length > query.limit && last
          ? encodeConversationCursor({ at: last.lastMessageAt, id: last.id })
          : null,
    };
  }

  /** How much the reader has not read, across every conversation they reach (CP-42's badges). */
  async unread(principal: Principal): Promise<ChatUnreadCount> {
    const side = this.access.side(principal);
    const counts = await this.chat.unreadAcross(
      await this.access.reach(principal, "read"),
      unreadFrom(side),
    );
    return {
      conversations: counts.length,
      messages: counts.reduce((sum, count) => sum + count, 0),
    };
  }

  async get(principal: Principal, id: string): Promise<ConversationView> {
    const side = this.access.side(principal);
    const row = await this.access.conversation(principal, id, "read");
    const [view] = await this.views([row], side);
    return view ?? toConversationView(row, 0);
  }

  async messages(
    principal: Principal,
    id: string,
    query: ChatMessageQuery,
  ): Promise<ChatMessagePage> {
    const side = this.access.side(principal);
    await this.access.conversation(principal, id, "read");
    const rows = await this.chat.messages(id, query.limit, query.cursor);
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) => toMessageView(row, side)),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  /** Mark read what the other side sent: a read receipt, which the read grant covers, told at once. */
  async markRead(principal: Principal, id: string, now = new Date()): Promise<ChatReadResult> {
    const side = this.access.side(principal);
    const conversation = await this.access.conversation(principal, id, "read");
    const marked = await this.chat.markRead(id, unreadFrom(side), now);
    if (marked > 0) await this.events.read(conversation, side, now);
    return { marked };
  }

  private async views(rows: ConversationRow[], side: ChatSide): Promise<ConversationView[]> {
    const unread = await this.chat.unread(
      rows.map((row) => row.id),
      unreadFrom(side),
    );
    return rows.map((row) => toConversationView(row, unread.get(row.id) ?? 0));
  }
}
