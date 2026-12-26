import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { InvitationsModule } from "../invitations/invitations.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { GuestLinksModule } from "./guest-links.module.js";
import { GuestsModule } from "./guests.module.js";
import { GuestAsksRepository } from "./messages/guest-asks.repository.js";
import { GuestBatchPlans } from "./messages/guest-batch-plan.service.js";
import { GuestBatchesController } from "./messages/guest-batches.controller.js";
import { GuestBatchesRepository } from "./messages/guest-batches.repository.js";
import { GuestBatches } from "./messages/guest-batches.service.js";
import { GuestHandMessages } from "./messages/guest-hand-messages.service.js";
import { GuestHandovers } from "./messages/guest-handovers.service.js";
import { GuestHomesRepository } from "./messages/guest-homes.repository.js";
import { GuestMessageClock } from "./messages/guest-message-clock.js";
import { GuestMessageOutcomes } from "./messages/guest-message-outcomes.service.js";
import { GuestMessageRoutes } from "./messages/guest-message-routes.service.js";
import { GuestMessageRuns } from "./messages/guest-message-runs.service.js";
import { GuestMessageTries } from "./messages/guest-message-tries.service.js";
import { GuestMessagesController } from "./messages/guest-messages.controller.js";
import { GuestMessagesRecord } from "./messages/guest-messages.record.js";
import { GuestRecipientsRepository } from "./messages/guest-recipients.repository.js";
import { GuestReminderDays } from "./messages/guest-reminder-days.service.js";
import { GuestReminderRuns } from "./messages/guest-reminder-runs.service.js";
import { GuestRemindersController } from "./messages/guest-reminders.controller.js";
import { GuestRemindersRepository } from "./messages/guest-reminders.repository.js";
import { GuestRemindersService } from "./messages/guest-reminders.service.js";

/**
 * An invitation on its way to the guests (module J, phase 3, D-372), behind the guest list's switch: who is sent what,
 * how each household is reached, and what became of it. It owns `invitation_batches` and `invitation_recipients`. The
 * words are the invitations module's, the people the guests module's, the links those of `GuestLinksModule`, and the
 * sending itself the notifications module's, which this one follows. The reminders that go out by themselves are batches
 * like any other (D-375); how often a home was asked is read by the calls too (`GuestCallsModule`).
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    InvitationsModule,
    GuestsModule,
    GuestLinksModule,
  ],
  controllers: [GuestBatchesController, GuestMessagesController, GuestRemindersController],
  providers: [
    GuestsFeatureGuard,
    GuestMessageClock,
    GuestHomesRepository,
    GuestBatchesRepository,
    GuestRecipientsRepository,
    GuestMessageRoutes,
    GuestBatchPlans,
    GuestHandovers,
    GuestMessageRuns,
    GuestMessageOutcomes,
    GuestMessageTries,
    GuestBatches,
    GuestHandMessages,
    GuestAsksRepository,
    GuestRemindersRepository,
    GuestReminderDays,
    GuestRemindersService,
    GuestReminderRuns,
    GuestMessagesRecord,
  ],
  exports: [GuestAsksRepository, GuestMessageClock, GuestMessagesRecord],
})
export class GuestMessagesModule {}
