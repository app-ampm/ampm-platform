import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { CheckExceptions } from "./check-exceptions.service.js";
import { CheckMarks } from "./check-marks.service.js";
import { CheckNotices } from "./check-notices.js";
import { CheckPeople } from "./check-people.service.js";
import { CheckRecord } from "./check-record.service.js";
import { ChecklistTemplatesController } from "./checklist-templates.controller.js";
import { ChecklistTemplatesRepository } from "./checklist-templates.repository.js";
import { ChecklistTemplates } from "./checklist-templates.service.js";
import { ChecksRepository } from "./checks.repository.js";
import { Checks } from "./checks.service.js";
import { EndedExceptions } from "./ended-exceptions.service.js";
import { FunctionStanding } from "./function-standing.service.js";
import { LateCheckReads } from "./late-checks.service.js";
import { ReadinessController } from "./readiness.controller.js";
import { Readiness } from "./readiness.service.js";

/**
 * Module F — is every function ready? (phase 4, D-401), behind the `wedding_day` feature switch. It owns the checks of a
 * function and AMPM's own list of them, and writes on a function how ready its checks make it, through the functions
 * module it stands on. What is late of them it says to the dashboard.
 */
@Module({
  imports: [PolicyModule, ConfigModule, NotificationModule, ProjectsModule, FunctionsModule],
  controllers: [ReadinessController, ChecklistTemplatesController],
  providers: [
    WeddingDayGuard,
    ChecksRepository,
    ChecklistTemplatesRepository,
    ChecklistTemplates,
    CheckPeople,
    FunctionStanding,
    Readiness,
    Checks,
    CheckRecord,
    CheckNotices,
    CheckMarks,
    CheckExceptions,
    EndedExceptions,
    LateCheckReads,
  ],
  exports: [LateCheckReads, ChecksRepository],
})
export class ReadinessModule {}
