import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RoomBlocksController } from "./room-blocks.controller.js";
import { RoomBlocksRepository } from "./room-blocks.repository.js";
import { RoomBlocks } from "./room-blocks.service.js";
import { RoomRatesService } from "./room-rates.service.js";
import { RoomReleaseReminders } from "./room-release-reminders.service.js";

/**
 * Module K — where a wedding's guests sleep (phase 3, D-382), behind the `guests` feature switch. It owns `room_blocks`,
 * the rooms its hotels hold for it. The hotels and their kinds of room are the hotels module's.
 *
 * Only the review of large changes stands on it, to find the rooms one touches.
 */
@Module({
  imports: [PolicyModule, ConfigModule, NotificationModule, ProjectsModule, HotelsModule],
  controllers: [RoomBlocksController],
  providers: [
    GuestsFeatureGuard,
    RoomBlocksRepository,
    RoomBlocks,
    RoomRatesService,
    RoomReleaseReminders,
  ],
  exports: [RoomBlocksRepository],
})
export class RoomsModule {}
