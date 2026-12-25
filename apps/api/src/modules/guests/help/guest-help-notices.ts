import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";

const KEY = "guest.asked";
const FAILURE = "guests.notice_failed";
const HOUR_MS = 60 * 60 * 1000;

/** What the team hears when a guest needs it (D-364). No message says who: it opens the page that does. */
@Injectable()
export class GuestHelpNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /**
   * The RSVP team of the wedding hears, or whoever runs it when it has none, at most once an hour however many ask:
   * on the day the links go out, many do.
   */
  async asked(projectId: string): Promise<void> {
    const who = async () => {
      const [seats, rsvpTeam] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.staff.ids(["RG"]),
      ]);
      const answering = seats.filter(({ id }) => rsvpTeam.includes(id));
      const heard = answering.length > 0 ? answering : seats.filter(({ isLead }) => isLead);
      const ids = [...new Set(heard.map(({ id }) => id))];
      return this.sender.notToldSince(ids, KEY, projectId, new Date(Date.now() - HOUR_MS));
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, KEY, wedding, FAILURE);
  }
}
