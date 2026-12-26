import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { CUES } from "./run-of-show-keys.js";

const FAILURE = "run_of_show.notice_failed";

/** What the crew hears of a run of show (D-407). Whoever sent it is not told of it. */
@Injectable()
export class RunOfShowNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly readers: TeamReaders,
  ) {}

  /** There is a new version: everyone on the wedding who reads it hears so. */
  async sent(projectId: string, actorId: string): Promise<void> {
    const crew = async () => {
      const readers = await this.readers.on(projectId, `${CUES}.read`);
      return readers.map(({ id }) => id).filter((id) => id !== actorId);
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(crew, "run_of_show.sent", wedding, FAILURE);
  }
}
