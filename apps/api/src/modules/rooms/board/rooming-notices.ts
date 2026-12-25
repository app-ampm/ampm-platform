import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";

const KEY = "rooms.look_again";
const FAILURE = "rooms.notice_failed";
const HOUR_MS = 60 * 60 * 1000;

/** What the hospitality team hears of the rooming board (D-383). No message names a guest or a room. */
@Injectable()
export class RoomingNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** Somebody who has a room no longer comes (AC-11.2). */
  dropped(projectId: string): Promise<void> {
    return this.tell(projectId, () => this.hospitality(projectId));
  }

  /** Somebody else changed rooms that were confirmed: told at most once an hour, since they come one after the other. */
  changed(projectId: string, actorId: string): Promise<void> {
    return this.tell(projectId, async () => {
      const others = (await this.hospitality(projectId)).filter((id) => id !== actorId);
      return this.sender.notToldSince(others, KEY, projectId, new Date(Date.now() - HOUR_MS));
    });
  }

  private async tell(projectId: string, who: () => Promise<string[]>): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, KEY, wedding, FAILURE);
  }

  /** The hospitality team of the wedding, or whoever runs it when it has none. */
  private async hospitality(projectId: string): Promise<string[]> {
    const [seats, team] = await Promise.all([
      this.records.teamsOf([projectId]),
      this.staff.ids(["HL"]),
    ]);
    const theirs = seats.filter(({ id }) => team.includes(id));
    const heard = theirs.length > 0 ? theirs : seats.filter(({ isLead }) => isLead);
    return [...new Set(heard.map(({ id }) => id))];
  }
}
