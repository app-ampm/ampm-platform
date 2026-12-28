import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { NotificationService } from "../../admin/notification/notification.service.js";

/** The one Sales sends by opening a demo by hand; its template (`DEFAULT_NOTIFICATION_TEMPLATES`) and event type. */
export const DEMO_GRANTED_NOTICE = "crm.demo_granted";
/** The one that follows a demo somebody opened themselves on the website (D-442). */
export const DEMO_WELCOME_NOTICE = "crm.demo_welcome";

/** Whom an email about a demo is for. */
interface Prospect {
  readonly id: string;
  readonly name: string;
  readonly email: string | null;
}

/**
 * The emails that bring a prospect to their demo: the invitation when Sales opens it (D-250), and, after they opened it
 * themselves, the way back to it (D-442). Neither names the mobile, only that it is the one given to AMPM. Best effort:
 * the demo is open already, and Sales tells whoever left no email.
 *
 * @example
 * await demoEmails.granted(lead);
 */
@Injectable()
export class DemoEmails {
  constructor(
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  granted(lead: Prospect): Promise<void> {
    return this.send(DEMO_GRANTED_NOTICE, lead);
  }

  welcome(lead: Prospect): Promise<void> {
    return this.send(DEMO_WELCOME_NOTICE, lead);
  }

  private async send(notice: string, lead: Prospect): Promise<void> {
    if (!lead.email) return;
    try {
      await this.notifications.queue({
        recipientType: "external",
        recipientId: lead.id,
        recipientAddress: lead.email,
        channel: "email",
        eventType: notice,
        templateKey: notice,
        entityType: "lead",
        entityId: lead.id,
        variables: { name: lead.name, link: `${this.env.WEB_APP_URL}/sign-in` },
      });
    } catch (error) {
      this.logger.warn("crm.demo_email.not_sent", {
        leadId: lead.id,
        notice,
        error: String(error),
      });
    }
  }
}
