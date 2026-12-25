import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";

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

  /** A guest needs somebody. */
  asked(projectId: string): Promise<void> {
    return this.tell(projectId, "guest.asked");
  }

  /** A reply came after the last day to answer, when the hotel may have its numbers already (AC-11.4). */
  repliedLate(projectId: string): Promise<void> {
    return this.tell(projectId, "guest.replied_late");
  }

  /** Somebody of the team was given one (D-370). */
  async given(projectId: string, userId: string): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(() => Promise.resolve([userId]), "guest.given", wedding, FAILURE);
  }

  /**
   * The RSVP team of the wedding hears, or whoever runs it when it has none, at most once an hour of each however many
   * there are: on the day the links go out, many are.
   */
  private async tell(projectId: string, key: string): Promise<void> {
    const who = async () => {
      const [seats, rsvpTeam] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.staff.ids(["RG"]),
      ]);
      const answering = seats.filter(({ id }) => rsvpTeam.includes(id));
      const heard = answering.length > 0 ? answering : seats.filter(({ isLead }) => isLead);
      const ids = [...new Set(heard.map(({ id }) => id))];
      return this.sender.notToldSince(ids, key, projectId, new Date(Date.now() - HOUR_MS));
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, key, wedding, FAILURE);
  }
}
