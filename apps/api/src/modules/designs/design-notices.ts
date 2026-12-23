import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { threadOf } from "./design-keys.js";
import type { DesignRow } from "./designs.repository.js";

const FAILURE = "designs.notice_failed";

const weddingOf = (projectId: string) => ({ entityType: "wedding_project", entityId: projectId });

/**
 * What the team hears of a wedding's designs (D-336), sent after the change commits. No message names a design: it
 * opens the wedding's designs. The family hears through its approvals.
 */
@Injectable()
export class DesignNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly comments: CommentsRepository,
  ) {}

  /** A design was given to somebody by somebody else. */
  async given(
    { projectId, ownerUserId }: Pick<DesignRow, "projectId" | "ownerUserId">,
    actorId: string,
  ): Promise<void> {
    if (ownerUserId === actorId) return;
    await this.sender.tell(
      async () => [ownerUserId],
      "design.given",
      weddingOf(projectId),
      FAILURE,
    );
  }

  /** A note was left on a version: whoever works on the design hears, and those who left one before. */
  async noted(
    { projectId, ownerUserId }: DesignRow,
    versionId: string,
    authorId: string,
  ): Promise<void> {
    const who = async () => {
      const authors = await this.comments.authors(threadOf(versionId), true);
      const onTeam = await this.teamAnd(projectId, ownerUserId);
      return [...new Set([ownerUserId, ...authors])].filter(
        (id) => id !== authorId && onTeam.has(id),
      );
    };
    await this.sender.tell(who, "design.note", weddingOf(projectId), FAILURE);
  }

  /** The family answered: whoever works on it, asked for it or runs the wedding, except who wrote the answer down. */
  async answered(
    { projectId, ownerUserId }: DesignRow,
    { askedBy, recordedBy }: { readonly askedBy: string; readonly recordedBy: string | null },
  ): Promise<void> {
    const who = async () => {
      const seats = await this.records.teamsOf([projectId]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      return [...new Set([ownerUserId, askedBy, ...leads])].filter((id) => id !== recordedBy);
    };
    await this.sender.tell(who, "design.answered", weddingOf(projectId), FAILURE);
  }

  /** Whoever can still open the wedding because they are on it; the owner may be a Super Admin, on no team. */
  private async teamAnd(projectId: string, ownerUserId: string): Promise<ReadonlySet<string>> {
    const seats = await this.records.teamsOf([projectId]);
    return new Set([ownerUserId, ...seats.map(({ id }) => id)]);
  }
}
