import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ClientGuestsController } from "./family/client-guests.controller.js";
import { ClientGuestsRepository } from "./family/client-guests.repository.js";
import { ClientGuestsService } from "./family/client-guests.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestHeadcountController } from "./guest-headcount.controller.js";
import { GuestHeadcountRepository } from "./guest-headcount.repository.js";
import { GuestHeadcounts } from "./guest-headcount.service.js";
import { GuestInvitesController } from "./guest-invites.controller.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";
import { GuestInvites } from "./guest-invites.service.js";
import { GuestListController } from "./guest-list.controller.js";
import { GuestListRecord } from "./guest-list.record.js";
import { GuestListRepository } from "./guest-list.repository.js";
import { GuestLists } from "./guest-list.service.js";
import { GuestPrivateController } from "./guest-private.controller.js";
import { GuestPrivateRepository } from "./guest-private.repository.js";
import { GuestPrivate } from "./guest-private.service.js";
import { GuestSettingsController } from "./guest-settings.controller.js";
import { GuestSettingsRepository } from "./guest-settings.repository.js";
import { GuestSettingsService } from "./guest-settings.service.js";
import { GuestStandings } from "./guest-standings.service.js";
import { GuestImportController } from "./import/guest-import.controller.js";
import { GuestImportRepository } from "./import/guest-import.repository.js";
import { GuestImports } from "./import/guest-import.service.js";
import { HouseholdGuestsRepository } from "./household-guests.repository.js";
import { HouseholdGuests } from "./household-guests.service.js";
import { HouseholdRepliesController } from "./household-replies.controller.js";
import { HouseholdRepliesRepository } from "./household-replies.repository.js";
import { HouseholdRepliesService } from "./household-replies.service.js";
import { HouseholdsController } from "./households.controller.js";
import { HouseholdsRepository } from "./households.repository.js";
import { Households } from "./households.service.js";

/**
 * Module J — the guests of a wedding (phase 3, D-353, D-354), behind a switch of their own (`guests`) inside the
 * weddings'. It owns `family_groups`, `guests`, `guest_function_attendance`, `rsvp_responses` and
 * `wedding_guest_settings`, and stands on the projects module, which answers whose wedding it is and holds it still for a write. What the guests are sent
 * is the invitations module's.
 *
 * The review of large changes stands on it, to count whom one touches, and so do the links guests answer from
 * (`GuestLinksModule`), and the report of how they answered. What the family reads of it is under `family/` (D-377).
 */
@Module({
  imports: [PolicyModule, ConfigModule, ProjectsModule],
  controllers: [
    GuestListController,
    HouseholdsController,
    GuestInvitesController,
    GuestImportController,
    GuestHeadcountController,
    HouseholdRepliesController,
    GuestPrivateController,
    GuestSettingsController,
    ClientGuestsController,
  ],
  providers: [
    GuestsFeatureGuard,
    GuestAudit,
    GuestListRepository,
    GuestLists,
    GuestInvitesRepository,
    GuestInvites,
    GuestImportRepository,
    GuestImports,
    HouseholdsRepository,
    Households,
    HouseholdGuestsRepository,
    HouseholdGuests,
    GuestHeadcountRepository,
    GuestHeadcounts,
    HouseholdRepliesRepository,
    HouseholdRepliesService,
    GuestPrivateRepository,
    GuestPrivate,
    GuestSettingsRepository,
    GuestSettingsService,
    GuestStandings,
    ClientGuestsRepository,
    ClientGuestsService,
    GuestListRecord,
  ],
  exports: [
    GuestListRecord,
    GuestListRepository,
    GuestAudit,
    HouseholdsRepository,
    HouseholdRepliesRepository,
    HouseholdRepliesService,
    GuestPrivateRepository,
    GuestSettingsRepository,
    GuestStandings,
    ClientGuestsService,
  ],
})
export class GuestsModule {}
