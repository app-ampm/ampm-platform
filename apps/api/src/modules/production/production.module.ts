import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ReadinessModule } from "../readiness/readiness.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { ArtistFeesService } from "./artist-fees.service.js";
import { ArtistFilesController } from "./artist-files.controller.js";
import { ArtistFiles } from "./artist-files.service.js";
import { ArtistsController } from "./artists.controller.js";
import { ArtistsRepository } from "./artists.repository.js";
import { Artists } from "./artists.service.js";
import { ItemChecks } from "./item-checks.service.js";
import { ProductionItemsRepository } from "./production-items.repository.js";
import { ProductionItems } from "./production-items.service.js";
import { ProductionWork } from "./production-work.service.js";
import { ProductionController } from "./production.controller.js";
import { Production } from "./production.service.js";

/**
 * Module H — who performs, and what a stage needs (phase 4, TW-64, D-405), behind the `wedding_day` feature switch. It
 * owns `artist_bookings` and `production_items`. The vendors that bring them are the vendors module's, the functions the
 * functions module's, and a check one of them answers is ticked by the readiness module, which this stands on.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    DocumentsModule,
    ProjectsModule,
    FunctionsModule,
    ReadinessModule,
    VendorsModule,
  ],
  controllers: [ProductionController, ArtistsController, ArtistFilesController],
  providers: [
    WeddingDayGuard,
    ArtistsRepository,
    ProductionItemsRepository,
    Production,
    Artists,
    ArtistFeesService,
    ArtistFiles,
    ItemChecks,
    ProductionItems,
    ProductionWork,
  ],
  exports: [ProductionWork],
})
export class ProductionModule {}
