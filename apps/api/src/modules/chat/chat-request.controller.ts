import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  conversationRequestCreate,
  uuid,
  type ConversationRequest,
  type ConversationRequestCreate,
  type ConversationRequestList,
  type ConversationWeddingList,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CallerChecked,
  CurrentPrincipal,
  EITHER_SIDE,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ChatRequestService } from "./chat-request.service.js";

const conversationParam = z.object({ id: uuid });
type ConversationParam = z.infer<typeof conversationParam>;

/**
 * A chat's tracked requests (AC-37.2, D-321), behind the `weddings` switch and apart from the chat's own routes,
 * whose answers the apps already installed read strictly. Reach is checked in the service, like the rest of
 * live chat.
 */
@Controller("chat/conversations/:id")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "ChatAccess finds the conversation among those the caller reaches, on either side",
  EITHER_SIDE,
)
export class ChatRequestController {
  constructor(private readonly requests: ChatRequestService) {}

  @Get("requests")
  list(
    @ZodParams(conversationParam) { id }: ConversationParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationRequestList> {
    return this.requests.list(principal, id);
  }

  @Get("weddings")
  weddings(
    @ZodParams(conversationParam) { id }: ConversationParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationWeddingList> {
    return this.requests.weddingsFor(principal, id);
  }

  @Post("requests")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  make(
    @ZodParams(conversationParam) { id }: ConversationParam,
    @ZodBody(conversationRequestCreate) body: ConversationRequestCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConversationRequest> {
    return this.requests.make(principal, id, body);
  }
}
