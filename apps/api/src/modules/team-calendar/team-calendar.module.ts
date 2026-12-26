import { Module } from "@nestjs/common";

import { IdentityModule } from "../../identity/identity.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RosterModule } from "../roster/roster.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { CalendarFeedsController } from "./calendar-feeds.controller.js";
import { CalendarLinks } from "./calendar-links.service.js";
import { TeamCalendarController } from "./team-calendar.controller.js";
import { TeamCalendarReads } from "./team-calendar.service.js";

/**
 * The team's calendar (TW-02, D-341): a leaf over the modules that have something on a day. It reads nothing itself;
 * each part comes from the module that owns the table, through what that module exports.
 */
@Module({
  imports: [
    PolicyModule,
    IdentityModule,
    ProjectsModule,
    FunctionsModule,
    RosterModule,
    ConsultancyModule,
    TasksModule,
    WeddingPaymentsModule,
    ApprovalsModule,
  ],
  controllers: [TeamCalendarController, CalendarFeedsController],
  providers: [WeddingsFeatureGuard, TeamCalendarReads, CalendarLinks],
})
export class TeamCalendarModule {}
