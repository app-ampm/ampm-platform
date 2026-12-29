import { Module } from "@nestjs/common";

import { BotCheckModule } from "../../common/bot-check/bot-check.module.js";
import { IdentityModule } from "../../identity/identity.module.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { IdentityDocumentsModule } from "../identity-documents/identity-documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { TravelModule } from "../travel/travel.module.js";
import { GuestsModule } from "./guests.module.js";
import { GuestHelpClaims } from "./help/guest-help-claims.service.js";
import { GuestHelpController } from "./help/guest-help.controller.js";
import { GuestHelpHolding } from "./help/guest-help-holding.service.js";
import { GuestHelpNotices } from "./help/guest-help-notices.js";
import { GuestHelpRepository } from "./help/guest-help.repository.js";
import { GuestHelp } from "./help/guest-help.service.js";
import { GuestLinkMaker } from "./links/guest-link-maker.service.js";
import { GuestLinksController } from "./links/guest-links.controller.js";
import { GuestLinksRecord } from "./links/guest-links.record.js";
import { GuestLinksRepository } from "./links/guest-links.repository.js";
import { GuestLinks } from "./links/guest-links.service.js";
import { RsvpAsks } from "./rsvp/rsvp-asks.service.js";
import { RsvpCodes } from "./rsvp/rsvp-codes.service.js";
import { RsvpHouseholds } from "./rsvp/rsvp-household.service.js";
import { RsvpIdentityController } from "./rsvp/rsvp-identity.controller.js";
import { RsvpIdentity } from "./rsvp/rsvp-identity.service.js";
import { RsvpLimits } from "./rsvp/rsvp-limits.js";
import { RsvpReplies } from "./rsvp/rsvp-replies.service.js";
import { RsvpReplyRepository } from "./rsvp/rsvp-reply.repository.js";
import { RsvpStanding } from "./rsvp/rsvp-standing.service.js";
import { ConfirmedGuestGuard, RsvpSessionGuard } from "./rsvp/rsvp-session.guard.js";
import { RsvpSessions } from "./rsvp/rsvp-sessions.service.js";
import { RsvpController } from "./rsvp/rsvp.controller.js";
import { RsvpFilesController } from "./rsvp/rsvp-files.controller.js";
import { RsvpFiles } from "./rsvp/rsvp-files.service.js";
import { RsvpWay } from "./rsvp/rsvp-way.service.js";
import { RsvpRepository } from "./rsvp/rsvp.repository.js";
import { Rsvp } from "./rsvp/rsvp.service.js";

/**
 * How guests answer for themselves (module J, phase 3, D-364, D-365, D-369), behind the guest list's switch: the links the
 * team hands out, a guest's own pages, which are public, and whoever they leave for the RSVP team to look at. It owns
 * `rsvp_tokens`, `guest_sessions` and `guest_support_requests`; the people are the guests module's. What is sent to
 * them stands on it, for the link in each message (`GuestMessagesModule`).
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
    RoomsModule,
    TravelModule,
    IdentityDocumentsModule,
  ],
  controllers: [
    GuestLinksController,
    GuestHelpController,
    RsvpController,
    RsvpFilesController,
    RsvpIdentityController,
  ],
  providers: [
    GuestsFeatureGuard,
    GuestLinksRepository,
    GuestLinkMaker,
    GuestLinks,
    GuestHelpRepository,
    GuestHelp,
    GuestHelpClaims,
    GuestHelpHolding,
    GuestHelpNotices,
    RsvpRepository,
    RsvpLimits,
    RsvpCodes,
    RsvpSessions,
    RsvpSessionGuard,
    ConfirmedGuestGuard,
    RsvpWay,
    RsvpIdentity,
    RsvpHouseholds,
    RsvpReplyRepository,
    RsvpStanding,
    RsvpReplies,
    RsvpAsks,
    RsvpFiles,
    Rsvp,
    GuestLinksRecord,
  ],
  exports: [GuestLinkMaker, GuestLinksRecord],
})
export class GuestLinksModule {}
