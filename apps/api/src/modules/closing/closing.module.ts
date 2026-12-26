import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { FinalAccountModule } from "../final-account/final-account.module.js";
import { LostPropertyModule } from "../lost-property/lost-property.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { TravelModule } from "../travel/travel.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { ArchivingController } from "./archiving.controller.js";
import { ArchivingsRepository } from "./archivings.repository.js";
import { ClosingExceptions } from "./closing-exceptions.service.js";
import { ClosingItemRecord } from "./closing-item-record.service.js";
import { ClosingListRepository } from "./closing-list.repository.js";
import { ClosingLists } from "./closing-list.service.js";
import { ClosingNotices } from "./closing-notices.js";
import { ClosingRecords } from "./closing-records.service.js";
import { ClosingTicks } from "./closing-ticks.service.js";
import { ClosingController } from "./closing.controller.js";
import { ReadingEnds } from "./reading-ends.service.js";
import { WeddingArchivings } from "./wedding-archiving.service.js";
import { WeddingClosing } from "./wedding-closing.service.js";

/**
 * Module F — closing a wedding (phase 4, D-427), behind the `wedding_day` feature switch, and what becomes of it once its
 * family has read it to the end (D-429). It owns the one checklist of a wedding's own and what was asked about archiving
 * it; what each item is checked against is asked of the modules that keep it, and the status, the archiving itself and the
 * family's places are the projects module's to move.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    TravelModule,
    LostPropertyModule,
    VendorsModule,
    FinalAccountModule,
  ],
  controllers: [ClosingController, ArchivingController],
  providers: [
    WeddingDayGuard,
    ClosingListRepository,
    ClosingRecords,
    ClosingLists,
    ClosingItemRecord,
    ClosingTicks,
    ClosingNotices,
    ClosingExceptions,
    WeddingClosing,
    ArchivingsRepository,
    WeddingArchivings,
    ReadingEnds,
  ],
  exports: [ClosingLists],
})
export class ClosingModule {}
