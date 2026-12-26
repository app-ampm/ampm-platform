import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { ArrivalsRepository } from "./arrivals.repository.js";
import { Arrivals } from "./arrivals.service.js";
import { CarsWrite } from "./cars/cars-write.js";
import { CarsController } from "./cars/cars.controller.js";
import { CarsRepository } from "./cars/cars.repository.js";
import { Cars } from "./cars/cars.service.js";
import { DriversSheets } from "./cars/drivers-sheet.service.js";
import { RideChangesRepository } from "./cars/ride-changes.repository.js";
import { RideChanges } from "./cars/ride-changes.service.js";
import { RideNotices } from "./cars/ride-notices.js";
import { RidesRepository } from "./cars/rides.repository.js";
import { Rides } from "./cars/rides.service.js";
import { WeddingCarsService } from "./cars/wedding-cars.service.js";
import { DeparturesController } from "./departures/departures.controller.js";
import { DeparturesRepository } from "./departures/departures.repository.js";
import { Departures } from "./departures/departures.service.js";
import { ClientTravelController } from "./family/client-travel.controller.js";
import { ClientTravelService } from "./family/client-travel.service.js";
import { GuestJourneys } from "./guest-journeys.service.js";
import { Journeys } from "./journeys.service.js";
import { TravelController } from "./travel.controller.js";
import { TravelRecord } from "./travel.record.js";
import { TravelRepository } from "./travel.repository.js";
import { TravelService } from "./travel.service.js";

/**
 * Module K — how a wedding's guests travel (phase 3, D-386, D-388), behind the `guests` feature switch. It owns
 * `travel_segments`, the journeys of its households, with who is on each; and under `cars/` `vehicles` and `transfers`,
 * the wedding's cars and who rides in them. `family/` is what the wedding's own family reads (D-391). The review of large changes stands on it, to find the journeys and rides one
 * touches, and a household's own page, which says how it travels (D-387). Where those who come sleep is the rooms
 * module's to say (D-390). Under `departures/` it owns `guest_departures`, who has gone home again, behind `wedding_day`
 * too (D-424); closing a wedding asks it who is still here.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    GuestsModule,
    RoomsModule,
  ],
  controllers: [TravelController, CarsController, DeparturesController, ClientTravelController],
  providers: [
    GuestsFeatureGuard,
    WeddingDayGuard,
    TravelRepository,
    TravelService,
    Journeys,
    ArrivalsRepository,
    Arrivals,
    GuestJourneys,
    DeparturesRepository,
    Departures,
    CarsRepository,
    RidesRepository,
    WeddingCarsService,
    CarsWrite,
    Cars,
    Rides,
    DriversSheets,
    RideChangesRepository,
    RideNotices,
    RideChanges,
    ClientTravelService,
    TravelRecord,
  ],
  exports: [TravelRepository, GuestJourneys, RidesRepository, TravelRecord, Journeys, Departures],
})
export class TravelModule {}
