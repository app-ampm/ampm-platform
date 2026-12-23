import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ClientRequestsRepository } from "./client-requests.repository.js";
import { FamilyRequestsController } from "./family-requests.controller.js";
import { FamilyRequestsService } from "./family-requests.service.js";
import { RequestNotices } from "./request-notices.js";
import { TeamRequestsController } from "./team-requests.controller.js";
import { TeamRequestsService } from "./team-requests.service.js";

/**
 * Module I — Client requests (phase 2 slice 2d): what a wedding's family asks of AMPM, and the thread about
 * it, behind the `weddings` feature switch. It stands on the projects module, which says whose wedding it is
 * and who is on it. PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [PolicyModule, NotificationModule, CommentsModule, ProjectsModule],
  controllers: [FamilyRequestsController, TeamRequestsController],
  providers: [
    WeddingsFeatureGuard,
    ClientRequestsRepository,
    RequestNotices,
    FamilyRequestsService,
    TeamRequestsService,
  ],
})
export class ClientRequestsModule {}
