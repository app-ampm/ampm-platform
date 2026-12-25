import { Inject, Injectable } from "@nestjs/common";
import type { GuestBatchTryRequest } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { ENV, type Env } from "../../../env.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { GuestBatchPlans } from "./guest-batch-plan.service.js";
import { carriesLink, messageOf, wordsFor } from "./guest-message-words.js";

/** What stands where a household's name goes, in a message nobody but the team reads. */
const SOMEBODY = { en: "Guest family", hi: "मेहमान परिवार" } as const;

/** An invitation's message, sent to whoever of the team asks, to see it as a guest will (TW-41, D-372). */
@Injectable()
export class GuestMessageTries {
  constructor(
    private readonly records: WeddingRecords,
    private readonly plans: GuestBatchPlans,
    private readonly settings: GuestSettingsRepository,
    private readonly notifications: NotificationService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** By email, at any hour. Its link leads to the guests' page without a key, so it opens nobody's invitation. */
  async send(
    principal: Principal,
    access: Access,
    projectId: string,
    { invitationId, language, side }: GuestBatchTryRequest,
  ): Promise<void> {
    const { name: wedding } = await this.records.require(principal, access, projectId);
    const { invitation, version } = await this.plans.agreed(projectId, invitationId);
    const type = invitation.invitationType;
    const { templateKey, variables } = messageOf({
      type,
      language,
      household: SOMEBODY[language],
      words: wordsFor(version, side, null) ?? "",
      wedding,
      settings: await this.settings.find(projectId),
      link: carriesLink(type) ? `${this.env.PUBLIC_SITE_URL}/rsvp` : null,
    });
    await this.notifications.queue({
      recipientType: "user",
      recipientId: staffId(principal),
      channel: "email",
      eventType: templateKey,
      templateKey,
      variables,
      entityType: "invitation",
      entityId: invitationId,
      required: true,
    });
  }
}
