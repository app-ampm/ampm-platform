import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { CueMoves } from "./cue-moves.service.js";
import { CuesRepository } from "./cues.repository.js";
import { Cues } from "./cues.service.js";
import { RunOfShowFiles } from "./run-of-show-files.service.js";
import { RunOfShowNotices } from "./run-of-show-notices.js";
import { RunOfShowController } from "./run-of-show.controller.js";
import { RunOfShow } from "./run-of-show.service.js";
import { SheetStandings } from "./sheet-standings.service.js";
import { SheetsRepository } from "./sheets.repository.js";
import { Sheets } from "./sheets.service.js";

/**
 * Module F — the run of show (phase 4, TW-73, D-407), behind the `wedding_day` feature switch. It owns
 * `run_of_show_items` and `run_of_show_versions`. The functions and their programmes are the functions module's, and the
 * vendors a cue stands for the vendors module's.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    DocumentsModule,
    ProjectsModule,
    FunctionsModule,
    VendorsModule,
  ],
  controllers: [RunOfShowController],
  providers: [
    WeddingDayGuard,
    CuesRepository,
    SheetsRepository,
    RunOfShow,
    RunOfShowNotices,
    RunOfShowFiles,
    Cues,
    CueMoves,
    Sheets,
    SheetStandings,
  ],
  // A large change of the wedding lists what is still to come (D-327).
  exports: [CuesRepository, CueMoves, Sheets, SheetStandings],
})
export class RunOfShowModule {}
