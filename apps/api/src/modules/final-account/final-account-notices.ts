import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const FAILURE = "final_account.notice_failed";

/** Which wedding's account, who moved it, and who had prepared it. */
export interface AccountMoved {
  readonly projectId: string;
  readonly actorId: string;
  readonly preparerId: string | null;
}

/** Who hears what of a final account (D-426). Nobody is told of what they did themselves. */
@Injectable()
export class FinalAccountNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** It waits for a yes: everybody who may give it hears so. */
  prepared(by: AccountMoved): Promise<void> {
    return this.tell("final_account.prepared", by, () => this.staff.ids(["FA", "SA"]));
  }

  approved(by: AccountMoved): Promise<void> {
    return this.tell("final_account.approved", by, () => this.runnersAnd(by));
  }

  /** It goes back: whoever prepared it hears so, and whoever runs the wedding once it had a yes. */
  returned(by: AccountMoved, wasApproved: boolean): Promise<void> {
    const preparer = async () => (by.preparerId === null ? [] : [by.preparerId]);
    return this.tell("final_account.returned", by, () =>
      wasApproved ? this.runnersAnd(by) : preparer(),
    );
  }

  private async runnersAnd({ projectId, preparerId }: AccountMoved): Promise<string[]> {
    const seats = await this.records.teamsOf([projectId]);
    const runners = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
    return preparerId === null ? runners : [...runners, preparerId];
  }

  private tell(
    key: string,
    { projectId, actorId }: AccountMoved,
    whom: () => Promise<string[]>,
  ): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    const others = async () => [...new Set(await whom())].filter((id) => id !== actorId);
    return this.sender.tell(others, key, wedding, FAILURE);
  }
}
