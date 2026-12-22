import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";

/**
 * What the team hears of their weddings (AC-06.1, D-306): in the app, with the push and the email beside
 * it, sent after the change commits. A notice that cannot be queued is logged and never fails the change.
 */
@Injectable()
export class WeddingNotices {
  constructor(private readonly sender: NoticeSender) {}

  /**
   * The wedding was given to `leadUserId` to run. No one is told of a wedding they took themselves, or
   * when the lead did not change (undefined).
   *
   * @example
   * await notices.leadGiven(projectId, request.projectLeadUserId, actorId);
   */
  async leadGiven(
    projectId: string,
    leadUserId: string | undefined,
    actorId: string,
  ): Promise<void> {
    if (leadUserId === undefined || leadUserId === actorId) return;
    await this.sender.tell(
      async () => [leadUserId],
      "wedding.lead_given",
      { entityType: "wedding_project", entityId: projectId },
      "projects.wedding.notice_failed",
    );
  }
}
