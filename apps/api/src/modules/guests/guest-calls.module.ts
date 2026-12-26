import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { GuestCallsController } from "./calls/guest-calls.controller.js";
import { GuestCallsRecord } from "./calls/guest-calls.record.js";
import { GuestCallsRepository } from "./calls/guest-calls.repository.js";
import { GuestCallsService } from "./calls/guest-calls.service.js";
import { HomesToCallController } from "./calls/homes-to-call.controller.js";
import { HomesToCallRepository } from "./calls/homes-to-call.repository.js";
import { HomesToCall } from "./calls/homes-to-call.service.js";
import { GuestMessagesModule } from "./guest-messages.module.js";
import { GuestsModule } from "./guests.module.js";

/**
 * Calling the homes that stay quiet (module J, phase 3 slice 3c, D-375), behind the guest list's switch. It owns
 * `guest_calls`. The households and their answers are the guests module's, and what they were sent before is the
 * messages module's.
 */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule, GuestsModule, GuestMessagesModule],
  controllers: [HomesToCallController, GuestCallsController],
  providers: [
    GuestsFeatureGuard,
    HomesToCallRepository,
    HomesToCall,
    GuestCallsRepository,
    GuestCallsService,
    GuestCallsRecord,
  ],
  exports: [GuestCallsRecord],
})
export class GuestCallsModule {}
