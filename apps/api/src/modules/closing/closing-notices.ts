import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const FAILURE = "closing.notice_failed";
const ARCHIVE_ASKED = "closing.archive_asked";

type Whom = () => Promise<readonly string[]>;

/**
 * What is heard of a wedding's last steps: leave to close it with something still open (D-427), and what becomes of it once
 * its family has read it to the end (D-429). Nobody is told of their own doing.
 */
@Injectable()
export class ClosingNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  private readonly superAdmins: Whom = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);

  /** Only a Super Admin can answer. */
  asked(projectId: string, actorId: string): Promise<void> {
    return this.tell("closing.exception_asked", projectId, actorId, this.superAdmins);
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

  archiveAsked(projectId: string, actorId: string): Promise<void> {
    return this.tell(ARCHIVE_ASKED, projectId, actorId, this.superAdmins);
  }

  archiveRefused(projectId: string, askerId: string | null, actorId: string): Promise<void> {
    return this.tell("closing.archive_refused", projectId, actorId, () =>
      this.runnersAnd(projectId, askerId),
    );
  }

  archived(projectId: string, askerId: string | null, actorId: string): Promise<void> {
    return this.tell("closing.archived", projectId, actorId, () =>
      this.runnersAnd(projectId, askerId),
    );
  }

  /** The family can open it again. */
  readAgain(projectId: string): Promise<void> {
    return this.tell("wedding.reading_again", projectId, null, this.family(projectId));
  }

  /** The family's last day is near: each of them hears it once in a window, however often this is asked. */
  readingEnds(projectId: string, since: Date): Promise<void> {
    const family = this.family(projectId);
    return this.remind("wedding.reading_ends", projectId, family, since);
  }

  /** The last day is over: whoever runs it can ask to archive it, and a Super Admin where nobody does. */
  readingOver(projectId: string, since: Date): Promise<void> {
    const whom = async () => {
      const runners = await this.runnersAnd(projectId, null);
      return runners.length > 0 ? runners : this.superAdmins();
    };
    return this.remind("closing.reading_over", projectId, whom, since);
  }

  /** It was asked for, and nobody has answered. */
  archiveWaits(projectId: string, since: Date): Promise<void> {
    return this.remind(ARCHIVE_ASKED, projectId, this.superAdmins, since);
  }

  private readonly family =
    (projectId: string): Whom =>
    async () =>
      (await this.records.familyOf(projectId)).map(({ id }) => id);

  /** Whoever asked may be Finance, who is on no wedding's team, and hears it all the same. */
  private async runnersAnd(projectId: string, askerId: string | null): Promise<string[]> {
    const seats = await this.records.teamsOf([projectId]);
    const runners = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
    return askerId === null ? runners : [...runners, askerId];
  }

  /** Those who have not heard this since then. */
  private remind(key: string, projectId: string, whom: Whom, since: Date): Promise<void> {
    const untold = async () => this.sender.notToldSince(await whom(), key, projectId, since);
    return this.tell(key, projectId, null, untold);
  }

  private tell(key: string, projectId: string, actorId: string | null, whom: Whom): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    const others = async () => [...new Set(await whom())].filter((id) => id !== actorId);
    return this.sender.tell(others, key, wedding, FAILURE);
  }
}
