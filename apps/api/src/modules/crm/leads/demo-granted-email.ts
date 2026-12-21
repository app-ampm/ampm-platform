import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { NotificationService } from "../../admin/notification/notification.service.js";

/** Its template (`DEFAULT_NOTIFICATION_TEMPLATES`) and event type. */
export const DEMO_GRANTED_NOTICE = "crm.demo_granted";

/**
 * Flow 1's demo invitation (D-250): when Sales grants a lead's demo, the prospect is emailed the link
 * to it, at the address on the lead. The message names no mobile, only that it is the one given to
 * AMPM. A lead with no email is told by Sales, as before. Best effort: the demo is already granted.
 *
 * @example
 * await demoGrantedEmail.send(lead);
 */
@Injectable()
export class DemoGrantedEmail {
  constructor(
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async send(lead: {
    readonly id: string;
    readonly name: string;
    readonly email: string | null;
  }): Promise<void> {
    if (!lead.email) return;
    try {
      await this.notifications.queue({
        recipientType: "external",
        recipientId: lead.id,
        recipientAddress: lead.email,
        channel: "email",
        eventType: DEMO_GRANTED_NOTICE,
        templateKey: DEMO_GRANTED_NOTICE,
        entityType: "lead",
        entityId: lead.id,
        variables: { name: lead.name, link: `${this.env.WEB_APP_URL}/sign-in` },
      });
    } catch (error) {
      this.logger.warn("crm.demo_granted.not_sent", { leadId: lead.id, error: String(error) });
    }
  }
}
