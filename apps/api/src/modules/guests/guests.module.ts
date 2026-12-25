import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestInvitesController } from "./guest-invites.controller.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";
import { GuestInvites } from "./guest-invites.service.js";
import { GuestListController } from "./guest-list.controller.js";
import { GuestListRepository } from "./guest-list.repository.js";
import { GuestLists } from "./guest-list.service.js";
import { GuestPrivateController } from "./guest-private.controller.js";
import { GuestPrivateRepository } from "./guest-private.repository.js";
import { GuestPrivate } from "./guest-private.service.js";
import { GuestSettingsController } from "./guest-settings.controller.js";
import { GuestSettingsRepository } from "./guest-settings.repository.js";
import { GuestSettingsService } from "./guest-settings.service.js";
import { HouseholdGuestsRepository } from "./household-guests.repository.js";
import { HouseholdGuests } from "./household-guests.service.js";
import { HouseholdsController } from "./households.controller.js";
import { HouseholdsRepository } from "./households.repository.js";
import { Households } from "./households.service.js";

/**
 * Module J — the guests of a wedding (phase 3, D-353, D-354), behind a switch of their own (`guests`) inside the
 * weddings'. It owns `family_groups`, `guests`, `guest_function_attendance` and `wedding_guest_settings`, and stands
 * on the projects module, which answers whose wedding it is and holds it still for a write. What the guests are sent
 * is the invitations module's.
 *
 * Only the review of large changes stands on it, to count whom one touches.
 */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule],
  controllers: [
    GuestListController,
    HouseholdsController,
    GuestInvitesController,
    GuestPrivateController,
    GuestSettingsController,
  ],
  providers: [
    GuestsFeatureGuard,
    GuestAudit,
    GuestListRepository,
    GuestLists,
    GuestInvitesRepository,
    GuestInvites,
    HouseholdsRepository,
    Households,
    HouseholdGuestsRepository,
    HouseholdGuests,
    GuestPrivateRepository,
    GuestPrivate,
    GuestSettingsRepository,
    GuestSettingsService,
  ],
  exports: [GuestListRepository],
})
export class GuestsModule {}
