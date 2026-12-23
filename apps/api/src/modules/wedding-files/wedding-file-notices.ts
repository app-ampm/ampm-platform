import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const FAILURE = "wedding_files.notice_failed";

/** Files come several at a time: whoever was told of the first is not told of the next ones. */
const TOGETHER_MS = 10 * 60 * 1000;

/**
 * What the team and the family hear of a wedding's files (D-339), sent after the change commits. No message names a
 * file: it opens the page that does.
 */
@Injectable()
export class WeddingFileNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
  ) {}

  /** AMPM shared one: everyone of the family who signs in may open it. */
  shared(projectId: string): Promise<void> {
    return this.tell(projectId, "file.shared", async () =>
      (await this.records.familyOf(projectId)).map(({ id }) => id),
    );
  }

  /** The family sent one: whoever runs the wedding hears. */
  added(projectId: string): Promise<void> {
    return this.tell(projectId, "file.added", async () =>
      (await this.records.teamsOf([projectId])).filter(({ isLead }) => isLead).map(({ id }) => id),
    );
  }

  private async tell(
    projectId: string,
    key: string,
    people: () => Promise<readonly string[]>,
  ): Promise<void> {
    const since = new Date(Date.now() - TOGETHER_MS);
    const who = async () => this.sender.notToldSince(await people(), key, projectId, since);
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, key, wedding, FAILURE);
  }
}
