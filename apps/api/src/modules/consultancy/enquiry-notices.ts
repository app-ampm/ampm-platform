import { Injectable } from "@nestjs/common";
import type { HotelProposalDecision } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import {
  HOTEL_TEAM_ALERT_ROLES,
  StaffAlertRecipients,
} from "../admin/notification/staff-alert-recipients.js";

/**
 * The Hotel team's side of Flow 2's notices (user-flows.md, D-203): a new enquiry lands in the team's
 * queue, an assignment reaches its owner, and the client's decision on a proposal reaches the owner (the
 * team while no one owns it). In-app, sent after the change commits and best-effort: a queue failure is
 * logged and never fails the change. The client's own notices stay with EnquiryTransitionWriter.
 */
@Injectable()
export class EnquiryNotices {
  constructor(
    private readonly notifications: NotificationService,
    private readonly recipients: StaffAlertRecipients,
    private readonly logger: AppLogger,
  ) {}

  /**
   * A client submitted an enquiry: the Hotel team (and the Super Admin) see it in their queue.
   *
   * @example
   * await notices.submitted(row.id);
   */
  async submitted(enquiryId: string): Promise<void> {
    await this.send(
      () => this.recipients.ids(HOTEL_TEAM_ALERT_ROLES),
      "enquiry.submitted",
      enquiryId,
    );
  }

  /** The enquiry was given to `assigneeId`, who is told; an unassignment tells no one. */
  async assigned(enquiryId: string, assigneeId: string | null): Promise<void> {
    if (!assigneeId) return;
    await this.send(async () => [assigneeId], "enquiry.assigned", enquiryId);
  }

  /** The client accepted, declined or asked to revise a proposal: its owner, or the team, is told. */
  async decided(
    enquiryId: string,
    ownerId: string | null,
    decision: HotelProposalDecision,
  ): Promise<void> {
    const who = ownerId ? async () => [ownerId] : () => this.recipients.ids(HOTEL_TEAM_ALERT_ROLES);
    await this.send(who, `enquiry.proposal_${decision}`, enquiryId);
  }

  private async send(
    recipientIds: () => Promise<readonly string[]>,
    key: string,
    enquiryId: string,
  ): Promise<void> {
    try {
      const ids = await recipientIds();
      await Promise.all(
        ids.map((recipientId) =>
          this.notifications.queue({
            recipientType: "user",
            recipientId,
            channel: "in_app",
            eventType: key,
            templateKey: key,
            entityType: "hotel_enquiry",
            entityId: enquiryId,
          }),
        ),
      );
    } catch (error) {
      this.logger.warn("consultancy.enquiry.notice_failed", {
        key,
        enquiryId,
        error: String(error),
      });
    }
  }
}
