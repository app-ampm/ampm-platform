import { Controller, Get } from "@nestjs/common";
import { uuid, type ChatConsoleView, type ConversationContextView } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CurrentPrincipal } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { ChatConsoleService } from "./chat-console.service.js";

/**
 * The staff chat console's reads (TW-98, D-223): `GET /chat/console` (canned replies, the unassigned
 * wait) and `GET /chat/conversations/:id/context` (the client panel). Reach is checked in the service,
 * so the routes carry the read limit like the rest of live chat.
 */
@Controller("chat")
@RateLimit(CLIENT_READS)
export class ChatConsoleController {
  constructor(private readonly console: ChatConsoleService) {}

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
}
