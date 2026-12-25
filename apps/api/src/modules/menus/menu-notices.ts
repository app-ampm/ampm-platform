import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { MenuRow } from "./menus.repository.js";

const FAILURE = "menus.notice_failed";

/**
 * What the team hears of a wedding's menus (D-378), sent after the change commits. No message names one: it opens the
 * page that does. That one waits for their answer the family hears through its approvals.
 */
@Injectable()
export class MenuNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
  ) {}

  /** The family answered: whoever asked for it or runs the wedding hears, except who wrote the answer down. */
  async answered(
    { projectId }: Pick<MenuRow, "projectId">,
    { askedBy, recordedBy }: { readonly askedBy: string; readonly recordedBy: string | null },
  ): Promise<void> {
    const who = async () => {
      const seats = await this.records.teamsOf([projectId]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      return [...new Set([askedBy, ...leads])].filter((id) => id !== recordedBy);
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "menu.answered", wedding, FAILURE);
  }
}
