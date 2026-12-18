import { Module } from "@nestjs/common";

import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { CrmModule } from "../crm/crm.module.js";
import { SubscriptionsModule } from "../crm/subscriptions/subscriptions.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { DashboardController } from "./dashboard.controller.js";
import { DashboardService } from "./dashboard.service.js";

/**
 * The staff dashboard (TW-01, D-233): a leaf over the modules whose lists its cards open. It reads
 * nothing itself; each count comes from the module that owns the table, through what that module exports.
 */
@Module({
  imports: [CrmModule, ConsultancyModule, HotelsModule, SubscriptionsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
