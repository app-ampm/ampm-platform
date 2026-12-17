import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { ChatAccess } from "./chat-access.js";
import { ChatSubjects } from "./chat-subject.js";
import { ChatWriteService } from "./chat-writes.service.js";
import { ChatController } from "./chat.controller.js";
import { ChatRepository } from "./chat.repository.js";
import { ChatService } from "./chat.service.js";

/**
 * Module Q, live chat (Q20, D-220): conversations and messages over REST. Who may hand a
 * conversation to whom comes from the policy kernel (PolicyModule's PrincipalService.staffHolding);
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [PolicyModule],
  controllers: [ChatController],
  providers: [ChatRepository, ChatAccess, ChatSubjects, ChatService, ChatWriteService],
})
export class ChatModule {}
