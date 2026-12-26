import { Module } from "@nestjs/common";

import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { CrmModule } from "../crm/crm.module.js";
import { SubscriptionsModule } from "../crm/subscriptions/subscriptions.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ReadinessModule } from "../readiness/readiness.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { DashboardController } from "./dashboard.controller.js";
import { DashboardService } from "./dashboard.service.js";
import { WeddingLateController } from "./wedding-late.controller.js";
import { WeddingLateReads } from "./wedding-late.service.js";

/**
 * The staff dashboard (TW-01, D-233), and what is late on the weddings (D-340): a leaf over the modules whose lists
 * they open. It reads nothing itself; each count comes from the module that owns the table, through what that
 * module exports.
 */
@Module({
  imports: [
    PolicyModule,
    CrmModule,
    ConsultancyModule,
    HotelsModule,
    SubscriptionsModule,
    ProjectsModule,
    TasksModule,
    WeddingPaymentsModule,
    VendorsModule,
    ReadinessModule,
  ],
  controllers: [DashboardController, WeddingLateController],
  providers: [WeddingsFeatureGuard, DashboardService, WeddingLateReads],
})
export class DashboardModule {}
