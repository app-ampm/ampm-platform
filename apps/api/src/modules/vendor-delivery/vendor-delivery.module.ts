import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { DeliveryStandings } from "./delivery-standings.service.js";
import { VendorDeliverablesRepository } from "./vendor-deliverables.repository.js";
import { VendorDeliverables } from "./vendor-deliverables.service.js";
import { VendorDeliveryController } from "./vendor-delivery.controller.js";
import { VendorFinishing } from "./vendor-finishing.service.js";
import { VendorPapersLink } from "./vendor-papers.link.js";
import { VendorStanding } from "./vendor-standing.service.js";
import { VendorWorkController } from "./vendor-work.controller.js";
import { VendorWork } from "./vendor-work.service.js";

/**
 * Module H — a wedding's vendors once they are chosen (phase 2, D-335), behind the `weddings` feature switch: what each
 * brings, when it is finished, and where a signed contract leaves it. It owns `vendor_deliverables`.
 *
 * It stands on the vendors module, whose options these are, and on the budget and its invoices, which say what AMPM
 * agreed to pay and has paid. None of them knows of it: it tells the budget who keeps the vendors, and the vendors
 * what ends with one. PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [ConfigModule, ProjectsModule, BudgetModule, WeddingPaymentsModule, VendorsModule],
  controllers: [VendorDeliveryController, VendorWorkController],
  providers: [
    WeddingsFeatureGuard,
    VendorDeliverablesRepository,
    VendorDeliverables,
    VendorFinishing,
    VendorStanding,
    VendorPapersLink,
    VendorWork,
    DeliveryStandings,
  ],
  // The report on vendors says how much of what each brings has come (D-342).
  exports: [DeliveryStandings],
})
export class VendorDeliveryModule {}
