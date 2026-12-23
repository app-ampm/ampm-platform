import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { BudgetApprovalSubject } from "./budget-approval-subject.js";
import { BudgetApprovals } from "./budget-approvals.service.js";
import { BudgetCategoriesController } from "./budget-categories.controller.js";
import { BudgetCategoriesRepository } from "./budget-categories.repository.js";
import { BudgetCategoriesService } from "./budget-categories.service.js";
import { BudgetCorrectionsRepository } from "./budget-corrections.repository.js";
import { BudgetFamilyController } from "./budget-family.controller.js";
import { BudgetHistory } from "./budget-history.service.js";
import { BudgetLinesRepository } from "./budget-lines.repository.js";
import { BudgetLinesService } from "./budget-lines.service.js";
import { BudgetProposals } from "./budget-proposals.service.js";
import { BudgetReads } from "./budget-reads.service.js";
import { BudgetSharing } from "./budget-sharing.service.js";
import { BudgetVersionsRepository } from "./budget-versions.repository.js";
import { BudgetWrites } from "./budget-writes.service.js";
import { BudgetController } from "./budget.controller.js";
import { ClientBudgetController } from "./client-budget.controller.js";
import { ClientBudgetService } from "./client-budget.service.js";

/**
 * Module G — Budget and finance (phase 2, D-322): a wedding's budget line by line, behind the `weddings`
 * feature switch, with one answer for its family, one for the team and one for those who may know AMPM's
 * costs. It stands on the projects module, which answers whose wedding it is, and on approvals, where it
 * registers its lines as something a family says yes to. The hotels' proposals a family accepted come from the
 * consultancy module (D-323). None of them imports this one. PrismaService and the
 * audit kernel are @Global.
 */
@Module({
  imports: [ProjectsModule, ApprovalsModule, ConsultancyModule, NotificationModule],
  controllers: [
    BudgetCategoriesController,
    BudgetController,
    BudgetFamilyController,
    ClientBudgetController,
  ],
  providers: [
    WeddingsFeatureGuard,
    BudgetCategoriesRepository,
    BudgetCategoriesService,
    BudgetLinesRepository,
    BudgetVersionsRepository,
    BudgetWrites,
    BudgetReads,
    BudgetCorrectionsRepository,
    BudgetHistory,
    BudgetProposals,
    BudgetLinesService,
    BudgetSharing,
    BudgetApprovals,
    BudgetApprovalSubject,
    ClientBudgetService,
  ],
})
export class BudgetModule {}
