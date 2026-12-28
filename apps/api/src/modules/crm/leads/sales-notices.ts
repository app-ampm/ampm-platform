import { Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { LeadsRepository } from "./leads.repository.js";

/** What Sales hears of a lead that came from the website. */
export type SalesNotice = "crm.enquiry_received" | "crm.demo_opened" | "crm.demo_requested";

/**
 * Tells whoever looks after a lead of something on it: its owner, or everybody in Sales while it has none. Best effort,
 * after the lead is saved: a queue hiccup must not fail what the visitor did.
 *
 * @example
 * await this.sales.tell(leadId, "crm.demo_opened");
 */
@Injectable()
export class SalesNotices {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
  ) {}

  /** Answers whether everybody was told. */
  async tell(leadId: string, notice: SalesNotice, ownerUserId?: string | null): Promise<boolean> {
    try {
      const recipients = ownerUserId ? [ownerUserId] : await this.leads.salesRecipientIds();
      await Promise.all(
        recipients.map((recipientId) =>
          this.notifications.queue({
            recipientType: "user",
            recipientId,
            channel: "in_app",
            eventType: notice,
            templateKey: notice,
            entityType: "lead",
            entityId: leadId,
          }),
        ),
      );
      return true;
    } catch {
      this.logger.warn("crm.sales_not_told", { leadId, notice });
      return false;
    }
  }
}
