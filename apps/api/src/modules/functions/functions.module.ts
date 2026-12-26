import { Module } from "@nestjs/common";

import { ChangesModule } from "../changes/changes.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ClientFunctionsController } from "./client-functions.controller.js";
import { ClientFunctionsService } from "./client-functions.service.js";
import { FunctionChecks } from "./function-checks.service.js";
import { FunctionDays } from "./function-days.service.js";
import { FunctionMoves } from "./function-moves.service.js";
import { FunctionProgrammeController } from "./function-programme.controller.js";
import { FunctionProgrammeRepository } from "./function-programme.repository.js";
import { FunctionProgrammeService } from "./function-programme.service.js";
import { FunctionStatusService } from "./function-status.service.js";
import { FunctionTypesController } from "./function-types.controller.js";
import { FunctionTypesRepository } from "./function-types.repository.js";
import { FunctionTypesService } from "./function-types.service.js";
import { ProgrammeFilesController } from "./programme-files/programme-files.controller.js";
import { ProgrammeFiles } from "./programme-files/programme-files.service.js";
import { WeddingFunctionsController } from "./wedding-functions.controller.js";
import { StandingFunctions } from "./standing-functions.service.js";
import { WeddingFunctionsRepository } from "./wedding-functions.repository.js";
import { WeddingFunctionsService } from "./wedding-functions.service.js";

/**
 * Module F — Functions (phase 2): what a wedding is made of, day by day, and the programme of each, behind
 * the `weddings` feature switch. It stands on the projects module, which answers whose wedding it is and
 * where it is held, on the hotels module for their venues, and on the documents module, which keeps the files
 * a family is given of its programme (D-339); none of them imports this one. It says which functions stand to `change-reviews` (D-327). PrismaService, ConfigService and the audit kernel are @Global.
 */
@Module({
  imports: [ProjectsModule, HotelsModule, ChangesModule, DocumentsModule],
  controllers: [
    FunctionTypesController,
    WeddingFunctionsController,
    FunctionProgrammeController,
    ClientFunctionsController,
    ProgrammeFilesController,
  ],
  providers: [
    WeddingsFeatureGuard,
    FunctionTypesRepository,
    FunctionTypesService,
    WeddingFunctionsRepository,
    WeddingFunctionsService,
    FunctionChecks,
    FunctionMoves,
    FunctionStatusService,
    FunctionProgrammeRepository,
    FunctionProgrammeService,
    ClientFunctionsService,
    ProgrammeFiles,
    FunctionDays,
    StandingFunctions,
  ],
  // The team's calendar shows them day by day (D-341).
  // What is laid out for the day stands on them, and a cue may come from the programme (phase 4).
  exports: [
    WeddingFunctionsRepository,
    FunctionDays,
    StandingFunctions,
    FunctionProgrammeRepository,
  ],
})
export class FunctionsModule {}
