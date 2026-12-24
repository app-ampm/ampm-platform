import { Injectable } from "@nestjs/common";
import {
  errors,
  type ConversationRequest,
  type ConversationRequestCreate,
  type ConversationRequestList,
  type ConversationWeddingList,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { RequestFromChat } from "../client-requests/request-from-chat.service.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { ChatAccess } from "./chat-access.js";
import { ChatEvents } from "./chat-events.js";
import { ChatRepository, type ConversationRow, type MessageRow } from "./chat.repository.js";

/** What the client reads in the thread, which is how a chat shows its request on every version of the app. */
const noteFor = (number: number): string =>
  `We’ve written this down as request ${number}, so it doesn’t get lost. You can follow it on your wedding’s page, under Requests.`;

/**
 * Turn into a request (TW-98, AC-37.2, D-321): whoever at AMPM may change a conversation makes a tracked request
 * of one of the client's messages, for the client who wrote it and in their words. The requests module makes it
 * and follows Flow 6 from there; this ties it to the message, which is made into one once, and says so in the
 * thread. A chat decides nothing itself: no route of this module approves anything (AC-37.3).
 */
@Injectable()
export class ChatRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ChatAccess,
    private readonly chat: ChatRepository,
    private readonly weddings: WeddingAbout,
    private readonly requests: RequestFromChat,
    private readonly audit: AuditService,
    private readonly events: ChatEvents,
  ) {}

  /** The requests made of this conversation's messages, for either side: those the reader may open. */
  async list(principal: Principal, id: string): Promise<ConversationRequestList> {
    await this.access.conversation(principal, id, "read");
    const links = await this.chat.requestLinks(id);
    const messageOf = new Map(links.map((link) => [link.clientRequestId, link.id]));
    const named = await this.requests.openable(principal, [...messageOf.keys()]);
    return {
      items: named.map((request) => ({ ...request, messageId: messageOf.get(request.id) ?? "" })),
    };
  }

  /** The weddings one of its messages may be a request for; the conversation's own when it names one. */
  async weddingsFor(principal: Principal, id: string): Promise<ConversationWeddingList> {
    if (principal.type !== "staff") throw errors.notFound("No such conversation");
    const { accountId, projectId } = await this.access.conversation(principal, id, "update");
    const all = await this.weddings.choicesOf(accountId);
    return { items: projectId === null ? all : all.filter((wedding) => wedding.id === projectId) };
  }

  async make(
    principal: Principal,
    id: string,
    { messageId, projectId: named, ...asked }: ConversationRequestCreate,
  ): Promise<ConversationRequest> {
    if (principal.type !== "staff") throw errors.notFound("No such conversation");
    const row = await this.access.conversation(principal, id, "update");
    const said = await this.said(id, messageId);
    const projectId = await this.weddingFor(row, named);
    await this.requests.assertInFamily(projectId, said.senderId);
    const actorId = principal.userId;
    const { request, message } = await this.prisma.$transaction(async (tx) => {
      const made = await this.requests.make(
        {
          ...asked,
          projectId,
          description: said.body,
          requestedByUserId: said.senderId,
          writtenByUserId: actorId,
        },
        tx,
      );
      return { request: made, message: await this.tie(row, messageId, made, actorId, tx) };
    });
    await Promise.all([
      this.requests.made(request, actorId),
      this.events.messageSent(row, message),
    ]);
    const { number, title, status } = request;
    return { id: request.id, messageId, number, title, status };
  }

  /** Ties the request to its message, unless somebody has just done the same, and says so in the thread. */
  private async tie(
    row: ConversationRow,
    messageId: string,
    request: { readonly id: string; readonly number: number },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<MessageRow> {
    if (!(await this.chat.tieRequest(messageId, request.id, actorId, tx))) throw alreadyOne();
    const event = { action: "update", entityType: "conversation", entityId: row.id } as const;
    const after = { messageId, clientRequestId: request.id };
    await this.audit.record({ ...event, after }, tx);
    const note = { senderType: "system" as const, senderId: null, body: noteFor(request.number) };
    return this.chat.addMessage(row.id, note, row.status, tx);
  }

  /** What the client said, and who of them; only a message of theirs becomes their request, and only once. */
  private async said(conversationId: string, messageId: string) {
    const message = await this.chat.clientMessage(conversationId, messageId);
    if (!message) {
      throw errors.validation([
        { path: "messageId", message: "Choose a message the client sent in this conversation" },
      ]);
    }
    if (message.clientRequestId !== null) throw alreadyOne();
    return message;
  }

  /** The conversation's own wedding, else the one that is named, else the client's only one. */
  private async weddingFor(row: ConversationRow, named: string | undefined): Promise<string> {
    if (row.projectId !== null) {
      if (named === undefined || named === row.projectId) return row.projectId;
      throw errors.validation([
        { path: "projectId", message: "This conversation is about another wedding" },
      ]);
    }
    const found = await this.weddings.forAccount(row.accountId, named);
    if (found !== null) return found;
    const isAnyone = (await this.weddings.choicesOf(row.accountId)).length > 0;
    if (!isAnyone) {
      throw errors.conflict(
        "This client has no wedding with AMPM yet, so there’s nowhere to put it",
      );
    }
    throw errors.validation([{ path: "projectId", message: "Choose which wedding it’s for" }]);
  }
}

const alreadyOne = () => errors.conflict("This message is a request already");
