import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { ChangesModule } from "../changes/changes.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ClientRequestsRepository } from "./client-requests.repository.js";
import { FamilyRequestsController } from "./family-requests.controller.js";
import { FamilyRequestsService } from "./family-requests.service.js";
import { RequestAccess } from "./request-access.service.js";
import { RequestCosts } from "./request-costs.service.js";
import { RequestFromChat } from "./request-from-chat.service.js";
import { RequestHolding } from "./request-holding.service.js";
import { RequestMaker } from "./request-maker.service.js";
import { RequestNotes } from "./request-notes.service.js";
import { RequestNotices } from "./request-notices.js";
import { RequestQueueController } from "./request-queue.controller.js";
import { RequestQueueRepository } from "./request-queue.repository.js";
import { RequestQueue } from "./request-queue.service.js";
import { RequestTeam } from "./request-team.service.js";
import { TeamRequestsController } from "./team-requests.controller.js";
import { TeamRequestsService } from "./team-requests.service.js";

/**
 * Module I — Client requests (phase 2 slices 2d and 2e): what a wedding's family asks of AMPM, the thread about
 * it, and the team's queue with its own notes, behind the `weddings` feature switch. It stands on the projects
 * module, which says whose wedding it is and who is on it, and on the budget, which says how far the cost of a
 * change goes (D-327); live chat makes a request of a message through `RequestFromChat`. PrismaService and the
 * audit kernel are @Global.
 */
@Module({
  imports: [
    PolicyModule,
    NotificationModule,
    CommentsModule,
    ProjectsModule,
    ChangesModule,
    BudgetModule,
  ],
  controllers: [FamilyRequestsController, RequestQueueController, TeamRequestsController],
  providers: [
    WeddingsFeatureGuard,
    ClientRequestsRepository,
    RequestQueueRepository,
    RequestMaker,
    RequestTeam,
    RequestNotices,
    RequestAccess,
    RequestCosts,
    FamilyRequestsService,
    TeamRequestsService,
    RequestHolding,
    RequestNotes,
    RequestQueue,
    RequestFromChat,
  ],
  exports: [RequestFromChat],
})
export class ClientRequestsModule {}
