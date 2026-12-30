import { Controller, Get, Post } from "@nestjs/common";
import {
  conversationEnquiryRequest,
  uuid,
  type ChatConsoleView,
  type ConversationContextView,
  type ConversationEnquiryRequest,
  type ConversationEnquiryResponse,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CallerChecked,
  CurrentPrincipal,
  SelfAudited,
  STAFF_ONLY,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ChatConsoleService } from "./chat-console.service.js";
import { ChatEnquiryService } from "./chat-enquiry.service.js";

/**
 * The staff chat console's reads (TW-98, D-223): `GET /chat/console` (canned replies, the unassigned
 * wait) and `GET /chat/conversations/:id/context` (the client panel). Reach is checked in the service,
 * so the routes carry the read limit like the rest of live chat.
 */
@Controller("chat")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "ChatAccess: staff alone, and only a conversation that their roles reach",
  STAFF_ONLY,
)
export class ChatConsoleController {
  constructor(
    private readonly console: ChatConsoleService,
    private readonly enquiries: ChatEnquiryService,
  ) {}

  @Get("console")
  settings(@CurrentPrincipal() principal: Principal): Promise<ChatConsoleView> {
    return this.console.console(principal);
  }

  @Get("conversations/:id/context")
  context(
    @ZodParams(z.object({ id: uuid })) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationContextView> {
    return this.console.conversationContext(principal, params.id);
  }

  /** Turn into a request (W4 slice 4e, D-225): raise a hotel enquiry from a client's message. */
  @Post("conversations/:id/enquiry")
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  raiseEnquiry(
    @ZodParams(z.object({ id: uuid })) params: { id: string },
    @ZodBody(conversationEnquiryRequest) body: ConversationEnquiryRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationEnquiryResponse> {
    return this.enquiries.raiseFrom(principal, params.id, body);
  }
}
