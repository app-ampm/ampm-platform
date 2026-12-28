import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";

/** What the Super Admins hear when the keys of a provider change: they decide where money and messages go. */
@Injectable()
export class KeyNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** Every one of them, whoever changed them too: a change in their name by somebody else is seen that way. */
  changed(keysId: string): Promise<void> {
    const who = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    const keys = { entityType: "provider_keys", entityId: keysId };
    return this.sender.tell(who, "system.keys_changed", keys, "provider_keys.notice_failed");
  }
}
