import { Module } from "@nestjs/common";

import { BotCheckModule } from "../../common/bot-check/bot-check.module.js";
import { IdentityModule } from "../../identity/identity.module.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { GuestsModule } from "./guests.module.js";
import { GuestHelpClaims } from "./help/guest-help-claims.service.js";
import { GuestHelpController } from "./help/guest-help.controller.js";
import { GuestHelpNotices } from "./help/guest-help-notices.js";
import { GuestHelpRepository } from "./help/guest-help.repository.js";
import { GuestHelp } from "./help/guest-help.service.js";
import { GuestLinksController } from "./links/guest-links.controller.js";
import { GuestLinksRepository } from "./links/guest-links.repository.js";
import { GuestLinks } from "./links/guest-links.service.js";
import { RsvpHouseholds } from "./rsvp/rsvp-household.service.js";
import { RsvpLimits } from "./rsvp/rsvp-limits.js";
import { ConfirmedGuestGuard, RsvpSessionGuard } from "./rsvp/rsvp-session.guard.js";
import { RsvpSessions } from "./rsvp/rsvp-sessions.service.js";
import { RsvpController } from "./rsvp/rsvp.controller.js";
import { RsvpRepository } from "./rsvp/rsvp.repository.js";
import { Rsvp } from "./rsvp/rsvp.service.js";

/**
 * How guests answer for themselves (module J, phase 3 slice 2a, D-364), behind the guest list's switch: the links the
 * team hands out, a guest's own pages, which are public, and whoever they leave for the RSVP team to look at. It owns
 * `rsvp_tokens`, `guest_sessions` and `guest_support_requests`; the people are the guests module's.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    IdentityModule,
    BotCheckModule,
    NotificationModule,
    ProjectsModule,
    GuestsModule,
  ],
  controllers: [GuestLinksController, GuestHelpController, RsvpController],
  providers: [
    GuestsFeatureGuard,
    GuestLinksRepository,
    GuestLinks,
    GuestHelpRepository,
    GuestHelp,
    GuestHelpClaims,
    GuestHelpNotices,
    RsvpRepository,
    RsvpLimits,
    RsvpSessions,
    RsvpSessionGuard,
    ConfirmedGuestGuard,
    RsvpHouseholds,
    Rsvp,
  ],
})
export class GuestLinksModule {}
