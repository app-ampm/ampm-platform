import { Injectable } from "@nestjs/common";
import type { HotelProposalDecision } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import {
  HOTEL_TEAM_ALERT_ROLES,
  StaffAlertRecipients,
} from "../admin/notification/staff-alert-recipients.js";
import { EnquiriesRepository } from "./enquiries.repository.js";

/** The record a notice opens. */
interface NoticeSubject {
  readonly entityType: "hotel_enquiry" | "hotel_proposal";
  readonly entityId: string;
}

const enquiry = (enquiryId: string): NoticeSubject => ({
  entityType: "hotel_enquiry",
  entityId: enquiryId,
});

/**
 * The Hotel team's side of Flow 2's notices (user-flows.md, D-203): a new enquiry lands in the team's
 * queue, an enquiry AMPM opens for a client reaches that client, an assignment reaches its owner, and the
 * client's decision on a proposal reaches the owner (the team while no one owns it); a proposal AMPM
 * shares reaches the client (D-250), an update AMPM writes them too (D-261), and a comment on its thread
 * the other side (D-228). In-app (a client's own also go by email, NotificationService), sent after the
 * change commits and best-effort: a queue failure is logged and never fails the change.
 * The client's status notices stay with EnquiryTransitionWriter.
 */
@Injectable()
export class EnquiryNotices {
  constructor(
    private readonly notifications: NotificationService,
    private readonly recipients: StaffAlertRecipients,
    private readonly enquiries: EnquiriesRepository,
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
      enquiry(enquiryId),
    );
  }

  /** AMPM opened an enquiry for a client from the client hub (D-229): that client is told. */
  async openedFor(enquiryId: string, requesterId: string): Promise<void> {
    await this.send(async () => [requesterId], "enquiry.opened_for_you", enquiry(enquiryId));
  }

  /** AMPM wrote the client an update on their enquiry (D-261): every client login on the account is told. */
  async updated(accountId: string, enquiryId: string): Promise<void> {
    await this.send(
      () => this.enquiries.accountClientUserIds(accountId),
      "enquiry.status_changed",
      enquiry(enquiryId),
    );
  }

  /** The enquiry was given to `assigneeId`, who is told; an unassignment tells no one. */
  async assigned(enquiryId: string, assigneeId: string | null): Promise<void> {
    if (!assigneeId) return;
    await this.send(async () => [assigneeId], "enquiry.assigned", enquiry(enquiryId));
  }

  /** The client accepted, declined or asked to revise a proposal: its owner, or the team, is told. */
  async decided(
    enquiryId: string,
    ownerId: string | null,
    decision: HotelProposalDecision,
  ): Promise<void> {
    const who = ownerId ? async () => [ownerId] : () => this.recipients.ids(HOTEL_TEAM_ALERT_ROLES);
    await this.send(who, `enquiry.proposal_${decision}`, enquiry(enquiryId));
  }

  /** The client commented on a proposal: the enquiry's owner, or the team, is told. */
  async commented(enquiryId: string, ownerId: string | null): Promise<void> {
    const who = ownerId ? async () => [ownerId] : () => this.recipients.ids(HOTEL_TEAM_ALERT_ROLES);
    await this.send(who, "proposal.comment_from_client", enquiry(enquiryId));
  }

  /** AMPM shared a proposal, a revised version too: every client login on the account is told (D-250). */
  async shared(accountId: string, proposalId: string): Promise<void> {
    await this.toClient(accountId, "proposal.shared", proposalId);
  }

  /** AMPM commented on a proposal: every client login on the account is told, and it opens the proposal. */
  async answered(accountId: string, proposalId: string): Promise<void> {
    await this.toClient(accountId, "proposal.comment_from_ampm", proposalId);
  }

  private async toClient(accountId: string, key: string, proposalId: string): Promise<void> {
    await this.send(() => this.enquiries.accountClientUserIds(accountId), key, {
      entityType: "hotel_proposal",
      entityId: proposalId,
    });
  }

  private async send(
    recipientIds: () => Promise<readonly string[]>,
    key: string,
    subject: NoticeSubject,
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
            entityType: subject.entityType,
            entityId: subject.entityId,
          }),
        ),
      );
    } catch (error) {
      this.logger.warn("consultancy.enquiry.notice_failed", {
        key,
        entityId: subject.entityId,
        error: String(error),
      });
    }
  }
}
