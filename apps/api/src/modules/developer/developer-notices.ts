import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";

/** What the Super Admins hear of the Developer page: it decides where money and messages go, and what everybody runs. */
@Injectable()
export class DeveloperNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** Every one of them, whoever changed them too: a change in their name by somebody else is seen that way. */
  keysChanged(keysId: string): Promise<void> {
    const who = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    const keys = { entityType: "provider_keys", entityId: keysId };
    return this.sender.tell(who, "system.keys_changed", keys, "provider_keys.notice_failed");
  }

  /** A release, a step back or something for the phones was asked for (D-447): the others, for whoever did sees it run. */
  updateStarted(jobId: string, startedBy: string): Promise<void> {
    const who = async () =>
      (await this.staff.ids(SUPER_ADMIN_ALERT_ROLES)).filter((id) => id !== startedBy);
    const job = { entityType: "update_job", entityId: jobId };
    return this.sender.tell(who, "system.update_started", job, "update_job.notice_failed");
  }
}
