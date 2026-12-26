import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { LostPropertyBoard } from "./lost-property-board.service.js";
import { LostPropertyPhotos } from "./lost-property-photos.service.js";
import { LostPropertyController } from "./lost-property.controller.js";
import { LostPropertyRecord } from "./lost-property.record.js";
import { LostPropertyRepository } from "./lost-property.repository.js";
import { LostProperty } from "./lost-property.service.js";

/**
 * Module K — what was found at a wedding, and who took it back (phase 4, D-425), behind the `wedding_day` feature
 * switch. It owns `lost_and_found_items`; the photos are the media module's. Closing a wedding asks it what still waits.
 */
@Module({
  imports: [PolicyModule, ConfigModule, MediaModule, ProjectsModule, FunctionsModule],
  controllers: [LostPropertyController],
  providers: [
    WeddingDayGuard,
    LostPropertyRepository,
    LostPropertyBoard,
    LostProperty,
    LostPropertyPhotos,
    LostPropertyRecord,
  ],
  exports: [LostPropertyBoard, LostPropertyRecord],
})
export class LostPropertyModule {}
