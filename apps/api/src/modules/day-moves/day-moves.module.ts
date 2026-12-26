import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ReadinessModule } from "../readiness/readiness.module.js";
import { DayMovesController } from "./day-moves.controller.js";
import { FunctionDayMoves } from "./function-day-moves.service.js";
import { WeddingDayMoves } from "./wedding-day-moves.service.js";

/**
 * Module F and D — a wedding and its functions on the day (phase 4 slice 5a, D-419), behind the `wedding_day` feature
 * switch. It has no table of its own: it moves the wedding through the projects module and a function through the
 * functions module, once the readiness module says that nothing required is open.
 */
@Module({
  imports: [PolicyModule, ProjectsModule, FunctionsModule, ReadinessModule],
  controllers: [DayMovesController],
  providers: [WeddingDayGuard, WeddingDayMoves, FunctionDayMoves],
})
export class DayMovesModule {}
