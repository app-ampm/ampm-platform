import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const FAILURE = "closing.notice_failed";

/** What the team hears of leave to close a wedding with something still open (D-427). Nobody is told of their own doing. */
@Injectable()
export class ClosingNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** Only a Super Admin can answer. */
  asked(projectId: string, actorId: string): Promise<void> {
    const superAdmins = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    return this.tell("closing.exception_asked", projectId, actorId, superAdmins);
  }

  /** Whoever asked hears the answer, and whoever runs the wedding. */
  answered(projectId: string, askerId: string | null, actorId: string): Promise<void> {
    return this.tell("closing.exception_answered", projectId, actorId, () =>
      this.runnersAnd(projectId, askerId),
    );
  }

  /** The leave is gone, so the item is open again. */
  ended(projectId: string, askerId: string | null, actorId: string): Promise<void> {
    return this.tell("closing.exception_ended", projectId, actorId, () =>
      this.runnersAnd(projectId, askerId),
    );
  }

  /** Whoever asked may be Finance, who is on no wedding's team, and hears it all the same. */
  private async runnersAnd(projectId: string, askerId: string | null): Promise<string[]> {
    const seats = await this.records.teamsOf([projectId]);
    const runners = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
    return askerId === null ? runners : [...runners, askerId];
  }

  private tell(
    key: string,
    projectId: string,
    actorId: string,
    whom: () => Promise<readonly string[]>,
  ): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    const others = async () => [...new Set(await whom())].filter((id) => id !== actorId);
    return this.sender.tell(others, key, wedding, FAILURE);
  }
}
