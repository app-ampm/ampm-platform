import { Module } from "@nestjs/common";

import { IdentityModule } from "../../identity/identity.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ChatAccess } from "./chat-access.js";
import { ChatAwayNotices } from "./chat-away.js";
import { ChatEvents } from "./chat-events.js";
import { ChatSocketAuth } from "./chat-socket-auth.js";
import { ChatSubjects } from "./chat-subject.js";
import { ChatWriteService } from "./chat-writes.service.js";
import { ChatController } from "./chat.controller.js";
import { ChatGateway } from "./chat.gateway.js";
import { ChatRepository } from "./chat.repository.js";
import { ChatService } from "./chat.service.js";

/**
 * Module Q, live chat (Q20, D-220, D-221): conversations and messages over REST, and the `/chat`
 * Socket.IO gateway that tells the other side at once. Who may hand a
 * conversation to whom comes from the policy kernel (PolicyModule's PrincipalService.staffHolding);
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [IdentityModule, PolicyModule, NotificationModule],
  controllers: [ChatController],
  providers: [
    ChatRepository,
    ChatAccess,
    ChatSubjects,
    ChatService,
    ChatWriteService,
    ChatEvents,
    ChatAwayNotices,
    ChatSocketAuth,
    ChatGateway,
  ],
})
export class ChatModule {}
