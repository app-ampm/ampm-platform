import { Module } from "@nestjs/common";

import { IdentityModule } from "../../identity/identity.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ClientRequestsModule } from "../client-requests/client-requests.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ChatAccess } from "./chat-access.js";
import { ChatAwayNotices } from "./chat-away.js";
import { ChatConsoleController } from "./chat-console.controller.js";
import { ChatConsoleService } from "./chat-console.service.js";
import { ChatEnquiryService } from "./chat-enquiry.service.js";
import { ChatContextRepository } from "./chat-context.repository.js";
import { ChatEvents } from "./chat-events.js";
import { ChatRequestController } from "./chat-request.controller.js";
import { ChatRequestService } from "./chat-request.service.js";
import { ChatSocketAuth } from "./chat-socket-auth.js";
import { ChatSubjects } from "./chat-subject.js";
import { ChatWriteService } from "./chat-writes.service.js";
import { ChatController } from "./chat.controller.js";
import { ChatGateway } from "./chat.gateway.js";
import { ChatRepository } from "./chat.repository.js";
import { ChatService } from "./chat.service.js";

/**
 * Module Q, live chat (Q20, D-220, D-221): conversations and messages over REST, and the `/chat`
 * Socket.IO gateway that tells the other side at once, and the staff console's reads (D-223). Who may hand a
 * conversation to whom comes from the policy kernel (PolicyModule's PrincipalService.staffHolding), and which
 * wedding a new one is about from the projects module (`WeddingAbout`, D-315); a message becomes a tracked
 * request through the client-requests module (`RequestFromChat`, D-321);
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [
    IdentityModule,
    PolicyModule,
    NotificationModule,
    ConsultancyModule,
    ProjectsModule,
    ClientRequestsModule,
  ],
  controllers: [ChatController, ChatConsoleController, ChatRequestController],
  providers: [
    ChatRepository,
    ChatAccess,
    ChatSubjects,
    ChatService,
    ChatWriteService,
    ChatEvents,
    ChatAwayNotices,
    ChatContextRepository,
    ChatConsoleService,
    ChatEnquiryService,
    ChatRequestService,
    WeddingsFeatureGuard,
    ChatSocketAuth,
    ChatGateway,
  ],
})
export class ChatModule {}
