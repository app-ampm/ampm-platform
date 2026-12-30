import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  chatMessageQuery,
  chatMessageSend,
  conversationAssign,
  conversationCreate,
  conversationListQuery,
  uuid,
  type ChatAssigneeList,
  type ChatMessagePage,
  type ChatMessageQuery,
  type ChatMessageSend,
  type ChatMessageView,
  type ChatReadResult,
  type ChatUnreadCount,
  type ConversationAssign,
  type ConversationCreate,
  type ConversationListQuery,
  type ConversationPage,
  type ConversationView,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  EITHER_SIDE,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ChatWriteService } from "./chat-writes.service.js";
import { ChatService } from "./chat.service.js";

const idParam = z.object({ id: uuid });

/**
 * Live chat over REST (Q20, W4 slice 4a, D-220): the history and the writes both sides share; the
 * real-time delivery comes with the gateway (4b). A client reaches their own account's conversations,
 * staff those §5.9 row 259 gives them; the services decide, so these routes carry no permission key
 * and are rate-limited like every route a client reaches.
 */
@Controller("chat/conversations")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "ChatAccess finds the conversation among those the caller reaches, on either side",
  EITHER_SIDE,
)
export class ChatController {
  constructor(
    private readonly reads: ChatService,
    private readonly writes: ChatWriteService,
  ) {}

  @Get()
  list(
    @ZodQuery(conversationListQuery) query: ConversationListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationPage> {
    return this.reads.list(principal, query);
  }

  @Post()
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  open(
    @ZodBody(conversationCreate) body: ConversationCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationView> {
    return this.writes.open(principal, body);
  }

  /** Declared before `:id`, which would otherwise take "unread" as an id. */
  @Get("unread")
  unread(@CurrentPrincipal() principal: Principal): Promise<ChatUnreadCount> {
    return this.reads.unread(principal);
  }

  @Get(":id")
  get(@ZodParams(idParam) params: { id: string }, @CurrentPrincipal() principal: Principal) {
    return this.reads.get(principal, params.id);
  }

  @Get(":id/messages")
  messages(
    @ZodParams(idParam) params: { id: string },
    @ZodQuery(chatMessageQuery) query: ChatMessageQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChatMessagePage> {
    return this.reads.messages(principal, params.id, query);
  }

  @Post(":id/messages")
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a message is its own append-only record: who sent it, when, and what it says")
  send(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(chatMessageSend) body: ChatMessageSend,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChatMessageView> {
    return this.writes.send(principal, params.id, body);
  }

  @Post(":id/read")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a read receipt: it stamps when the other side's messages were read, nothing else")
  read(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChatReadResult> {
    return this.reads.markRead(principal, params.id);
  }

  @Post(":id/close")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  close(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationView> {
    return this.writes.close(principal, params.id);
  }

  @Patch(":id/assignment")
  @SelfAudited()
  assign(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(conversationAssign) body: ConversationAssign,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationView> {
    return this.writes.assign(principal, params.id, body);
  }

  @Get(":id/assignees")
  assignees(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChatAssigneeList> {
    return this.writes.assignees(principal, params.id);
  }
}
