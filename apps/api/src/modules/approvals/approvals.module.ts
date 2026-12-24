import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { AnswerDaysRepository } from "./answer-days.repository.js";
import { AnswerDays } from "./answer-days.service.js";
import { AnswerStandingsRepository } from "./answer-standings.repository.js";
import { AnswerStandings } from "./answer-standings.service.js";
import { ApprovalAnswers } from "./approval-answers.service.js";
import { ApprovalNotices } from "./approval-notices.js";
import { ApprovalRegistry } from "./approval-registry.js";
import { ApprovalReminders } from "./approval-reminders.service.js";
import { ApprovalRequests } from "./approval-requests.service.js";
import { ApprovalsController } from "./approvals.controller.js";
import { ApprovalsRepository } from "./approvals.repository.js";
import { ApprovalsService } from "./approvals.service.js";
import { ClientApprovalsController } from "./client-approvals.controller.js";
import { ClientApprovalsService } from "./client-approvals.service.js";
import { WeddingApprovalsController } from "./wedding-approvals.controller.js";
import { WeddingApprovals } from "./wedding-approvals.service.js";

/**
 * Module I — Approvals (phase 2, D-317): asking a wedding's family to decide on one exact version of a
 * record, behind the `weddings` feature switch. It stands below every module that has something to approve
 * and imports none of them: each registers its own kind of record (`ApprovalRegistry`), asks through
 * `ApprovalRequests` inside its own change, and is told of the answer. PrismaService, ConfigService and the
 * audit kernel are @Global.
 */
@Module({
  imports: [PolicyModule, NotificationModule, DocumentsModule],
  controllers: [ApprovalsController, WeddingApprovalsController, ClientApprovalsController],
  providers: [
    ApprovalsRepository,
    ApprovalRegistry,
    ApprovalRequests,
    ApprovalAnswers,
    ApprovalNotices,
    ApprovalReminders,
    ApprovalsService,
    ClientApprovalsService,
    WeddingApprovals,
    AnswerDaysRepository,
    AnswerDays,
    AnswerStandingsRepository,
    AnswerStandings,
  ],
  exports: [
    ApprovalRegistry,
    ApprovalRequests,
    ApprovalNotices,
    ApprovalsService,
    ClientApprovalsService,
    // A wedding moves on once its key approvals are in (D-318).
    WeddingApprovals,
    // The team's calendar shows the day each is to be answered by (D-341).
    AnswerDays,
    // The reports say what the families were asked, and when they answered (D-342).
    AnswerStandings,
  ],
})
export class ApprovalsModule {}
