import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { IncidentsModule } from "../incidents/incidents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ReadinessModule } from "../readiness/readiness.module.js";
import { RunOfShowModule } from "../run-of-show/run-of-show.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { TravelModule } from "../travel/travel.module.js";
import { DayPhoneController } from "./day-phone.controller.js";
import { KeptWeddingsService } from "./kept-weddings.service.js";
import { PhoneChangeTakers } from "./phone-change-takers.js";
import { PhoneChangesRepository } from "./phone-changes.repository.js";
import { PhoneChanges } from "./phone-changes.service.js";

/** Working without a signal on a wedding's days (phase 4, D-412), behind the `wedding_day` feature switch. */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    ProjectsModule,
    ReadinessModule,
    RunOfShowModule,
    IncidentsModule,
    TasksModule,
    TravelModule,
  ],
  controllers: [DayPhoneController],
  providers: [
    WeddingDayGuard,
    KeptWeddingsService,
    PhoneChanges,
    PhoneChangeTakers,
    PhoneChangesRepository,
  ],
})
export class DayPhoneModule {}
