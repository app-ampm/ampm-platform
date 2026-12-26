import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { GuestStays } from "./board/guest-stays.service.js";
import { HouseholdRoomsRepository } from "./board/household-rooms.repository.js";
import { HouseholdRoomsService } from "./board/household-rooms.service.js";
import { RoomChanges } from "./board/room-changes.service.js";
import { RoomCover } from "./board/room-cover.service.js";
import { RoomDropsRepository } from "./board/room-drops.repository.js";
import { RoomDrops } from "./board/room-drops.service.js";
import { RoomPeople } from "./board/room-people.service.js";
import { RoomingNotices } from "./board/rooming-notices.js";
import { RoomingController } from "./board/rooming.controller.js";
import { RoomingRecord } from "./board/rooming.record.js";
import { RoomingRepository } from "./board/rooming.repository.js";
import { RoomingBoard } from "./board/rooming.service.js";
import { ClientRoomsController } from "./family/client-rooms.controller.js";
import { ClientRoomsService } from "./family/client-rooms.service.js";
import { RoomingListsController } from "./lists/rooming-lists.controller.js";
import { RoomingListsRepository } from "./lists/rooming-lists.repository.js";
import { RoomingLists } from "./lists/rooming-lists.service.js";
import { RoomBlocksController } from "./room-blocks.controller.js";
import { RoomBlocksRepository } from "./room-blocks.repository.js";
import { RoomBlocks } from "./room-blocks.service.js";
import { RoomKinds } from "./room-kinds.service.js";
import { RoomRatesService } from "./room-rates.service.js";
import { RoomReleaseReminders } from "./room-release-reminders.service.js";

/**
 * Module K — where a wedding's guests sleep (phase 3, D-382, D-383, D-385), behind the `guests` feature switch. It
 * owns `room_blocks`, the rooms the hotels hold; under `board/` `room_allocations` with who is in them and
 * `household_stays`, what a household said of where it stays; and under `lists/` `rooming_lists`, what each hotel was
 * given of them. `family/` is what the wedding's own family reads. The hotels and their kinds of room are the hotels
 * module's, and the guests the guests module's.
 *
 * The review of large changes stands on it, to find the rooms one touches, and a household's own page, which says whether
 * it needs one (D-387).
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    HotelsModule,
    GuestsModule,
  ],
  controllers: [
    RoomBlocksController,
    RoomingController,
    RoomingListsController,
    ClientRoomsController,
  ],
  providers: [
    GuestsFeatureGuard,
    RoomKinds,
    RoomBlocksRepository,
    RoomBlocks,
    RoomRatesService,
    RoomReleaseReminders,
    RoomingRepository,
    RoomCover,
    RoomingNotices,
    RoomChanges,
    RoomingBoard,
    RoomPeople,
    HouseholdRoomsRepository,
    HouseholdRoomsService,
    GuestStays,
    RoomDropsRepository,
    RoomDrops,
    RoomingListsRepository,
    RoomingLists,
    ClientRoomsService,
    RoomingRecord,
  ],
  exports: [RoomBlocksRepository, RoomingRepository, GuestStays, RoomingRecord],
})
export class RoomsModule {}
