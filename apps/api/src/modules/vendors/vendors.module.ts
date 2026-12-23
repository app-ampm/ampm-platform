import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { MediaModule } from "../media/media.module.js";
import { VendorAvailabilityReads } from "./vendor-availability-reads.service.js";
import { VendorAvailabilityController } from "./vendor-availability.controller.js";
import { VendorAvailabilityRepository } from "./vendor-availability.repository.js";
import { VendorAvailabilityService } from "./vendor-availability.service.js";
import { VendorBankPapers } from "./vendor-bank-details.service.js";
import { VendorCategoriesController } from "./vendor-categories.controller.js";
import { VendorCategoriesRepository } from "./vendor-categories.repository.js";
import { VendorCategoriesService } from "./vendor-categories.service.js";
import { VendorPortfolioController } from "./vendor-portfolio.controller.js";
import { VendorPortfolio } from "./vendor-portfolio.service.js";
import { VendorPrivateController } from "./vendor-private.controller.js";
import { VendorPrivateRepository } from "./vendor-private.repository.js";
import { VendorPrivate } from "./vendor-private.service.js";
import { VendorStatusRepository } from "./vendor-status.repository.js";
import { VendorStatusChanges } from "./vendor-status.service.js";
import { VendorsController } from "./vendors.controller.js";
import { VendorsRepository } from "./vendors.repository.js";
import { VendorsService } from "./vendors.service.js";

/**
 * Module H — Vendors (phase 2, D-328): who AMPM buys from for a wedding, what each of them does, and when it is
 * free, behind the `weddings` feature switch. A vendor's contact, its rating and notes, and its bank details are
 * each a route, a permission and a model of their own (AC-08.5). The documents module keeps the bank paper, and
 * the media module the pictures of its work.
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [DocumentsModule, MediaModule, ConfigModule],
  controllers: [
    VendorCategoriesController,
    VendorsController,
    VendorPrivateController,
    VendorAvailabilityController,
    VendorPortfolioController,
  ],
  providers: [
    WeddingsFeatureGuard,
    VendorCategoriesRepository,
    VendorCategoriesService,
    VendorsRepository,
    VendorsService,
    VendorStatusRepository,
    VendorStatusChanges,
    VendorPortfolio,
    VendorPrivateRepository,
    VendorPrivate,
    VendorBankPapers,
    VendorAvailabilityRepository,
    VendorAvailabilityReads,
    VendorAvailabilityService,
  ],
})
export class VendorsModule {}
