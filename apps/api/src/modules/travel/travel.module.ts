import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { Journeys } from "./journeys.service.js";
import { TravelController } from "./travel.controller.js";
import { TravelRepository } from "./travel.repository.js";
import { TravelService } from "./travel.service.js";

/**
 * Module K — how a wedding's guests travel (phase 3, D-386), behind the `guests` feature switch. It owns
 * `travel_segments`, the journeys of its households, with who is on each. Only the review of large changes stands on it,
 * to find the journeys one touches.
 */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule],
  controllers: [TravelController],
  providers: [GuestsFeatureGuard, TravelRepository, TravelService, Journeys],
  exports: [TravelRepository],
})
export class TravelModule {}
