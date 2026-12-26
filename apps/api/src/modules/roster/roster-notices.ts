import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";

const FAILURE = "roster.notice_failed";

/** What somebody hears of their shifts (D-409). Whoever sent the times is not told of their own. */
@Injectable()
export class RosterNotices {
  constructor(private readonly sender: NoticeSender) {}

  /** Something of their times is new: that there are any, that they changed, or that they are off one. */
  async sent(projectId: string, userIds: readonly string[], actorId: string): Promise<void> {
    const who = async () => [...new Set(userIds)].filter((id) => id !== actorId);
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "roster.sent", wedding, FAILURE);
  }
}
