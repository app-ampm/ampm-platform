import { Injectable } from "@nestjs/common";
import {
  errors,
  type ChatAssigneeList,
  type ChatMessageSend,
  type ChatMessageView,
  type ConversationAssign,
  type ConversationCreate,
  type ConversationView,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { ConversationStatus } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalService } from "../../policy/principal.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { ChatAccess } from "./chat-access.js";
import { ChatAwayNotices } from "./chat-away.js";
import { ChatEvents } from "./chat-events.js";
import { CHAT_KEY, staffCan, topicSubjects } from "./chat-reach.js";
import { ChatSubjects } from "./chat-subject.js";
import { ChatRepository, type ConversationRow } from "./chat.repository.js";
import { ChatService } from "./chat.service.js";
import { toMessageView, type ChatSide } from "./chat.view.js";

/** Staff write into no conversation that nobody of the family opens any more. */
const OVER =
  "The family can’t read about this wedding any more. Start a new conversation with them";

/** A message moves the conversation to the other side's turn. */
const STATUS_AFTER: Record<ChatSide, ConversationStatus> = {
  client: "open",
  staff: "waiting_on_client",
};

/**
 * Live chat, the writes (Q20, D-220): open a conversation, on its wedding, with its first message, send (a message to
 * a closed conversation reopens it, CP-42), close, and assign to a member of staff whose grants reach
 * it. Opening, closing and assigning are audited with the change; a message is its own append-only
 * record (sender, time, body), so it is not copied into the audit log.
 */
@Injectable()
export class ChatWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ChatAccess,
    private readonly chat: ChatRepository,
    private readonly subjects: ChatSubjects,
    private readonly weddings: WeddingAbout,
    private readonly reads: ChatService,
    private readonly audit: AuditService,
    private readonly principals: PrincipalService,
    private readonly events: ChatEvents,
    private readonly away: ChatAwayNotices,
  ) {}

  async open(principal: Principal, request: ConversationCreate): Promise<ConversationView> {
    const { side, userId } = this.access.actor(principal);
    const accountId = await this.accountFor(principal, request);
    const about = await this.subjects.about(principal, accountId, request);
    if (side === "staff" && !staffCan(principal, "create", about)) {
      throw errors.forbidden("You cannot open this kind of conversation");
    }
    const id = await this.prisma.$transaction(async (tx) => {
      const data = { accountId, ...about, subject: request.subject, status: STATUS_AFTER[side] };
      const first = { senderType: side, senderId: userId, body: request.body };
      const conversationId = await this.chat.create(data, first, tx);
      const after = { accountId, ...about, subject: request.subject, status: data.status };
      await this.audit.record(
        { action: "create", entityType: "conversation", entityId: conversationId, after },
        tx,
      );
      return conversationId;
    });
    await this.events.changed({ id, accountId, projectId: about.projectId, topic: about.topic });
    return this.reads.get(principal, id);
  }

  async send(principal: Principal, id: string, request: ChatMessageSend): Promise<ChatMessageView> {
    const { side, userId } = this.access.actor(principal);
    const conversation = await this.access.conversation(principal, id, "create");
    const { projectId } = conversation;
    if (projectId && (await this.weddings.isReadToTheEnd(projectId))) throw errors.conflict(OVER);
    const row = await this.prisma.$transaction((tx) =>
      this.chat.addMessage(
        id,
        { senderType: side, senderId: userId, body: request.body },
        STATUS_AFTER[side],
        tx,
      ),
    );
    await this.events.messageSent(conversation, row);
    if (side === "staff") await this.away.afterStaffReply(conversation, row);
    return toMessageView(row, side);
  }

  async close(principal: Principal, id: string, now = new Date()): Promise<ConversationView> {
    const { userId } = this.access.actor(principal);
    const row = await this.access.conversation(principal, id, "update");
    if (row.status === "closed") throw errors.conflict("This conversation is already closed");
    await this.prisma.$transaction(async (tx) => {
      await this.chat.update(id, { status: "closed", closedAt: now, updatedBy: userId }, tx);
      const change = { before: { status: row.status }, after: { status: "closed" } };
      await this.audit.record(
        { action: "update", entityType: "conversation", entityId: id, ...change },
        tx,
      );
    });
    await this.events.changed(row);
    return this.reads.get(principal, id);
  }

  async assign(
    principal: Principal,
    id: string,
    request: ConversationAssign,
  ): Promise<ConversationView> {
    if (principal.type !== "staff") throw errors.notFound("No such conversation");
    const row = await this.access.conversation(principal, id, "update");
    const to = request.assignedUserId;
    if (to !== null && !(await this.handlers(row, [to])).some((member) => member.id === to)) {
      throw errors.validation([
        { path: "assignedUserId", message: "That person cannot handle this conversation" },
      ]);
    }
    await this.prisma.$transaction(async (tx) => {
      await this.chat.update(id, { assignedUserId: to, updatedBy: principal.userId }, tx);
      const change = {
        before: { assignedUserId: row.assignee?.id ?? null },
        after: { assignedUserId: to },
      };
      await this.audit.record(
        { action: "update", entityType: "conversation", entityId: id, ...change },
        tx,
      );
    });
    await this.events.changed(row);
    return this.reads.get(principal, id);
  }

  /** The staff the conversation can be handed to: whose grants reach it to reply (TW-98's assign). */
  async assignees(principal: Principal, id: string): Promise<ChatAssigneeList> {
    if (principal.type !== "staff") throw errors.notFound("No such conversation");
    return { items: await this.handlers(await this.access.conversation(principal, id, "update")) };
  }

  private handlers(row: ConversationRow, userIds?: readonly string[]) {
    const facts = { projectId: row.projectId ?? undefined, subjects: topicSubjects(row.topic) };
    return this.principals.staffHolding(`${CHAT_KEY}.create`, userIds, facts);
  }

  /** The client's own account (they never name one); the account staff name, which must exist. */
  private async accountFor(principal: Principal, request: ConversationCreate): Promise<string> {
    if (principal.type === "client") {
      if (request.accountId !== undefined) {
        throw errors.validation([
          { path: "accountId", message: "A client writes from their own account" },
        ]);
      }
      return this.access.clientAccount(principal, "create");
    }
    if (request.accountId === undefined) {
      throw errors.validation([{ path: "accountId", message: "Choose the account to write to" }]);
    }
    if (!(await this.chat.accountExists(request.accountId)))
      throw errors.notFound("No such account");
    return request.accountId;
  }
}
