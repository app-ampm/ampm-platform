import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RosterNotices } from "./roster-notices.js";
import { RosterController } from "./roster.controller.js";
import { Roster } from "./roster.service.js";
import { RosterFiles } from "./roster-files.service.js";
import { ShiftDays } from "./shift-days.service.js";
import { ShiftMoves } from "./shift-moves.service.js";
import { ShiftsRepository } from "./shifts.repository.js";
import { Shifts } from "./shifts.service.js";

/**
 * Module M — who of AMPM's is where at a wedding (phase 4, TW-72, D-409), behind the `wedding_day` feature switch. It
 * owns `staff_assignments`. The functions are the functions module's.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    DocumentsModule,
    ProjectsModule,
    FunctionsModule,
  ],
  controllers: [RosterController],
  providers: [
    WeddingDayGuard,
    ShiftsRepository,
    ShiftDays,
    Roster,
    RosterFiles,
    RosterNotices,
    Shifts,
    ShiftMoves,
  ],
  // A large change of the wedding lists what is still to come (D-327); the calendar shows somebody their own (D-341).
  // What a phone kept of them is made by the list of its changes (D-421).
  exports: [ShiftsRepository, ShiftDays, ShiftMoves],
})
export class RosterModule {}
