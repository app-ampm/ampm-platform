import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { GuestCallsModule } from "../guests/guest-calls.module.js";
import { GuestLinksModule } from "../guests/guest-links.module.js";
import { GuestMessagesModule } from "../guests/guest-messages.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { IdentityDocumentsModule } from "../identity-documents/identity-documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { TravelModule } from "../travel/travel.module.js";
import { GuestDataController } from "./guest-data.controller.js";
import { GuestDataRepository } from "./guest-data.repository.js";
import { GuestData } from "./guest-data.service.js";
import { guestRecordsProvider } from "./guest-records.js";

/**
 * Module S — what a guest may ask about their own details (phase 3 slice 7c, D-394), behind the `guests` switch. It owns
 * no table: each module that holds something of a guest says what, and takes it off, by a `GuestRecord` of its own
 * (`common/guest-record.ts`), and this one goes through all of them.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    GuestsModule,
    GuestLinksModule,
    GuestMessagesModule,
    GuestCallsModule,
    RoomsModule,
    TravelModule,
    IdentityDocumentsModule,
  ],
  controllers: [GuestDataController],
  providers: [GuestsFeatureGuard, GuestDataRepository, GuestData, guestRecordsProvider],
})
export class GuestDataModule {}
