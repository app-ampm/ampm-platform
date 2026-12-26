import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { AccountFiguresReads } from "./account-figures.service.js";
import { AccountStandings } from "./account-standings.service.js";
import { FamilyClosingController } from "./family-closing.controller.js";
import { FamilyClosing } from "./family-closing.service.js";
import { FinalAccountNotices } from "./final-account-notices.js";
import { FinalAccountController } from "./final-account.controller.js";
import { FinalAccountRepository } from "./final-account.repository.js";
import { FinalAccounts } from "./final-account.service.js";

/**
 * Module G — what a wedding came to in the end (phase 4, D-426), behind the `wedding_day` feature switch. It owns
 * `project_final_accounts`; the invoices, the payments and the costs are read through the modules that keep them.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    BudgetModule,
    WeddingPaymentsModule,
  ],
  controllers: [FinalAccountController, FamilyClosingController],
  providers: [
    WeddingDayGuard,
    FinalAccountRepository,
    AccountFiguresReads,
    FinalAccountNotices,
    FinalAccounts,
    FamilyClosing,
    AccountStandings,
  ],
  exports: [FinalAccounts, AccountStandings],
})
export class FinalAccountModule {}
