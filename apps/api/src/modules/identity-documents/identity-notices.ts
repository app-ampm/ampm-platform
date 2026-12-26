import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";

/** What the Super Admins hear each time an identity document is opened (AC-12.10, D-392). */
@Injectable()
export class IdentityNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /**
   * Every one of them but whoever opened it; with no other, that one hears it too, so that an opening in their name by
   * somebody else is still seen.
   */
  async opened(projectId: string, openedBy: string): Promise<void> {
    const who = async () => {
      const all = await this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
      const others = all.filter((id) => id !== openedBy);
      return others.length > 0 ? others : all;
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "identity.opened", wedding, "identity.notice_failed");
  }
}
