import { Injectable } from "@nestjs/common";

import { AppLogger } from "../../common/logger.service.js";
import { WeddingApprovers } from "../../policy/wedding-approvers.js";
import { NoticeSender, type NoticeSubject } from "../admin/notification/notice-sender.js";
import { ApprovalRegistry, recordOf } from "./approval-registry.js";
import type { ApprovalRow } from "./approvals.repository.js";

const FAILURE = "approvals.notice_failed";

/** What a notice needs of the approval it is about. */
export type NoticedApproval = Pick<
  ApprovalRow,
  "projectId" | "recordType" | "recordId" | "requestedByUserId"
>;

/** The record itself, which the family reads and answers on. */
const askedAbout = ({
  recordType,
  recordId,
}: Pick<ApprovalRow, "recordType" | "recordId">): NoticeSubject => ({
  entityType: recordType,
  entityId: recordId,
});

/**
 * What the family hears of an approval (permission-matrix §8, AC-29.1): only those who may answer it, never
 * the others who read the wedding. Sent after the change commits; a notice that cannot be queued is logged
 * and never fails the change. Who acts on the answer hears of it from the record's own module.
 */
@Injectable()
export class ApprovalNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly approvers: WeddingApprovers,
    private readonly registry: ApprovalRegistry,
    private readonly logger: AppLogger,
  ) {}

  /** AMPM asked: everyone who may answer hears it, and whoever asked hears that it went out. */
  async requested(approval: NoticedApproval): Promise<void> {
    await this.toApprovers(approval, "approval.requested");
    const { recordId, requestedByUserId } = approval;
    try {
      const records = await this.registry.describe([approval]);
      const { opens } = recordOf(approval, records);
      await this.sender.tell(async () => [requestedByUserId], "approval.sent", opens, FAILURE);
    } catch (error) {
      this.logger.warn(FAILURE, { key: "approval.sent", recordId, error: String(error) });
    }
  }

  /**
   * AMPM asked about these on purpose, so whoever asked needs no word that it went out. Several come as one
   * message about the wedding, which opens everything that waits, and not as one message each.
   */
  async askedTogether(
    projectId: string,
    records: readonly Pick<ApprovalRow, "recordType" | "recordId">[],
  ): Promise<void> {
    const [first] = records;
    if (!first) return;
    const wedding = { entityType: "wedding_project", entityId: projectId };
    const subject = records.length === 1 ? askedAbout(first) : wedding;
    await this.sender.tell(
      () => this.approversOn(projectId),
      "approval.requested",
      subject,
      FAILURE,
    );
  }

  /** The day to answer by is near: whoever has not answered yet hears it. */
  async reminded(approval: ApprovalRow): Promise<void> {
    const answered = approval.decisions.map(({ approver }) => approver.id);
    await this.toApprovers(approval, "approval.reminder", answered);
  }

  /**
   * AMPM reminds these people of everything that waits for them on a wedding, in one message that opens the
   * list.
   */
  async askedAgain(projectId: string, userIds: readonly string[]): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(async () => userIds, "approval.asked_again", wedding, FAILURE);
  }

  /** AMPM wrote an answer down for someone: they hear it, so nobody answers in their name unseen. */
  async recordedFor(approval: NoticedApproval, approverUserId: string): Promise<void> {
    await this.sender.tell(
      async () => [approverUserId],
      "approval.recorded",
      askedAbout(approval),
      FAILURE,
    );
  }

  /** One person's answer settled it: the others who were asked need not answer any more. */
  async settledFor(approval: NoticedApproval, approverUserId: string): Promise<void> {
    await this.toApprovers(approval, "approval.settled", [approverUserId]);
  }

  private async toApprovers(
    approval: NoticedApproval,
    key: string,
    except: readonly string[] = [],
  ): Promise<void> {
    const who = () => this.approversOn(approval.projectId, except);
    await this.sender.tell(who, key, askedAbout(approval), FAILURE);
  }

  /** Those of the wedding's family who may answer and sign in already. */
  private async approversOn(projectId: string, except: readonly string[] = []): Promise<string[]> {
    return (await this.approvers.of([projectId]))
      .filter(({ userId, isActive }) => isActive && !except.includes(userId))
      .map(({ userId }) => userId);
  }
}
