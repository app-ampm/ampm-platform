import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { AfterwardsNotices } from "./afterwards-notices.js";
import { AfterwardsController } from "./afterwards.controller.js";
import { AfterwardsRepository } from "./afterwards.repository.js";
import { FamilyAfterwardsController } from "./family-afterwards.controller.js";
import { FamilyAfterwardsService } from "./family-afterwards.service.js";
import { WeddingAfterwards } from "./wedding-afterwards.service.js";

/**
 * Module O — what a family has once its wedding is over (phase 4, D-428), behind the `wedding_day` feature switch: the
 * address of its photos, and what it told AMPM.
 */
@Module({
  imports: [PolicyModule, NotificationModule, ProjectsModule],
  controllers: [AfterwardsController, FamilyAfterwardsController],
  providers: [
    WeddingDayGuard,
    AfterwardsRepository,
    AfterwardsNotices,
    WeddingAfterwards,
    FamilyAfterwardsService,
  ],
})
export class AfterwardsModule {}
