import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { FEEDBACK_READ } from "./afterwards-keys.js";

const FAILURE = "afterwards.notice_failed";
const PHOTOS_SHARED = "wedding.photos_shared";
const EVER = new Date(0);

/** What is said of a wedding's photos and of its family's feedback (D-428). */
@Injectable()
export class AfterwardsNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly readers: TeamReaders,
  ) {}

  /** The family hears once that its photos are there, however often the address is changed; the words name no site. */
  galleryShared(projectId: string): Promise<void> {
    const untold = async () => {
      const family = (await this.records.familyOf(projectId)).map(({ id }) => id);
      return this.sender.notToldSince(family, PHOTOS_SHARED, projectId, EVER);
    };
    return this.sender.tell(untold, PHOTOS_SHARED, this.about(projectId), FAILURE);
  }

  /** Those on the wedding who may read it hear that one of the family said how it was. */
  feedbackGiven(projectId: string): Promise<void> {
    const readers = async () =>
      (await this.readers.on(projectId, FEEDBACK_READ)).map(({ id }) => id);
    return this.sender.tell(readers, "wedding.feedback_given", this.about(projectId), FAILURE);
  }

  private readonly about = (entityId: string) => ({ entityType: "wedding_project", entityId });
}
