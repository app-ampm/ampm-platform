import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { DayPhoneController } from "./day-phone.controller.js";
import { KeptWeddingsService } from "./kept-weddings.service.js";

/** Working without a signal on a wedding's days (phase 4, D-412), behind the `wedding_day` feature switch. */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule],
  controllers: [DayPhoneController],
  providers: [WeddingDayGuard, KeptWeddingsService],
})
export class DayPhoneModule {}
