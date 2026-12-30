import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ClientIncidentsController } from "./client-incidents.controller.js";
import { IncidentBoard } from "./incident-board.service.js";
import { IncidentHolders } from "./incident-holders.service.js";
import { IncidentMoves } from "./incident-moves.service.js";
import { IncidentNotices } from "./incident-notices.js";
import { IncidentPhotosController } from "./incident-photos.controller.js";
import { IncidentPhotosRepository } from "./incident-photos.repository.js";
import { IncidentPhotos } from "./incident-photos.service.js";
import { IncidentRecord } from "./incident-record.service.js";
import { IncidentStandings } from "./incident-standings.service.js";
import { IncidentsController } from "./incidents.controller.js";
import { IncidentsGoingUp } from "./incidents-going-up.service.js";
import { IncidentsRecord } from "./incidents.record.js";
import { IncidentsRepository } from "./incidents.repository.js";
import { Incidents } from "./incidents.service.js";

/**
 * Module M — what goes wrong at a wedding (phase 4, TW-75, D-411), behind the `wedding_day` feature switch. It owns
 * `incidents`, their lines and whose photos they have, and takes a serious one up when nobody was given it in time.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    MediaModule,
    ProjectsModule,
    FunctionsModule,
  ],
  controllers: [IncidentsController, IncidentPhotosController, ClientIncidentsController],
  providers: [
    WeddingDayGuard,
    IncidentsRepository,
    IncidentRecord,
    IncidentBoard,
    IncidentHolders,
    IncidentNotices,
    Incidents,
    IncidentMoves,
    IncidentPhotosRepository,
    IncidentPhotos,
    IncidentsGoingUp,
    IncidentStandings,
    IncidentsRecord,
  ],
  exports: [Incidents, IncidentMoves, IncidentsRepository, IncidentStandings, IncidentsRecord],
})
export class IncidentsModule {}
