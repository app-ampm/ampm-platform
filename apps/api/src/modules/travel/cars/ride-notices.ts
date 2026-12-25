import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { whoHears } from "../../projects/who-hears.js";

/** What the hospitality team hears of a wedding's cars (D-388). No message names a guest or a car. */
@Injectable()
export class RideNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** Somebody who has a seat no longer comes, or travels otherwise than it was planned for (AC-11.3). */
  async changed(projectId: string): Promise<void> {
    const who = async () => {
      const [seats, team] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.staff.ids(["HL"]),
      ]);
      return whoHears(seats, team);
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "travel.look_again", wedding, "travel.notice_failed");
  }
}
