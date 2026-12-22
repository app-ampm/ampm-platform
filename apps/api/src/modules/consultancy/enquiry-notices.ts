import { Injectable } from "@nestjs/common";
import type { HotelProposalDecision } from "@ampm/core";

import { NoticeSender, type NoticeSubject } from "../admin/notification/notice-sender.js";
import {
  HOTEL_TEAM_ALERT_ROLES,
  StaffAlertRecipients,
} from "../admin/notification/staff-alert-recipients.js";
import { EnquiriesRepository } from "./enquiries.repository.js";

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
 * The client's status notices stay with EnquiryTransitionWriter, and what they hear of their visits and
 * booking steps with BookingNotices (D-265).
 */
@Injectable()
export class EnquiryNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly recipients: StaffAlertRecipients,
    private readonly enquiries: EnquiriesRepository,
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

  /**
   * The client accepted, declined or asked to revise a proposal: its owner, or the team, is told, and so is
   * whoever `askedBy` names, the person who asked a wedding's family (D-317). Whoever wrote the answer down
   * for the client (`writtenBy`) knows it already.
   */
  async decided(
    enquiryId: string,
    ownerId: string | null,
    decision: HotelProposalDecision,
    { askedBy, writtenBy }: { askedBy?: string; writtenBy?: string | null } = {},
  ): Promise<void> {
    const who = async () => {
      const team = ownerId ? [ownerId] : await this.recipients.ids(HOTEL_TEAM_ALERT_ROLES);
      const all = new Set([...team, ...(askedBy === undefined ? [] : [askedBy])]);
      return [...all].filter((id) => id !== writtenBy);
    };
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
    await this.sender.tell(recipientIds, key, subject, "consultancy.enquiry.notice_failed");
  }
}
