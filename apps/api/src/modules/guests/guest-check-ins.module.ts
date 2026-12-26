import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { CheckInsController } from "./check-ins/check-ins.controller.js";
import { CheckInsRepository } from "./check-ins/check-ins.repository.js";
import { GuestCheckIns } from "./check-ins/check-ins.service.js";

/**
 * Who is in the room at a function (phase 4 slice 5d, D-422): `function_check_ins`, behind the switches of the day and of
 * the guests. It stands on the functions, which say when each is.
 */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule, FunctionsModule],
  controllers: [CheckInsController],
  providers: [WeddingDayGuard, GuestsFeatureGuard, CheckInsRepository, GuestCheckIns],
  exports: [GuestCheckIns],
})
export class GuestCheckInsModule {}
