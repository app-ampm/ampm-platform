import { Injectable } from "@nestjs/common";

import { WeddingApprovers } from "../../policy/wedding-approvers.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { threadOf } from "./design-keys.js";
import type { DesignRow } from "./designs.repository.js";

const FAILURE = "designs.notice_failed";

/** Comments come several at a time, pin after pin: whoever was told of the first is not told of the next ones. */
const TOGETHER_MS = 10 * 60 * 1000;

const weddingOf = (projectId: string) => ({ entityType: "wedding_project", entityId: projectId });

/**
 * What the team and the family hear of a wedding's designs (D-336, D-337), sent after the change commits. No message
 * names a design: it opens the page that does. That one waits for their answer the family hears through its approvals.
 */
@Injectable()
export class DesignNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly comments: CommentsRepository,
    private readonly approvers: WeddingApprovers,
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

  /**
   * The family wrote about a version: whoever works on the design or runs the wedding hears, with whoever showed them
   * that version or wrote about it before.
   */
  async familyWrote(design: DesignRow, versionId: string): Promise<void> {
    const { projectId, ownerUserId, versions } = design;
    const who = async () => {
      const [seats, authors, onTeam] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.comments.authors(threadOf(versionId)),
        this.teamAnd(projectId, ownerUserId),
      ]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      const shownBy = versions.find(({ id }) => id === versionId)?.sender?.id ?? ownerUserId;
      const people = [...new Set([ownerUserId, shownBy, ...leads, ...authors])];
      return this.notToldYet(
        people.filter((id) => onTeam.has(id)),
        "design.written",
        projectId,
      );
    };
    await this.sender.tell(who, "design.written", weddingOf(projectId), FAILURE);
  }

  /** AMPM wrote about a version: those who may answer hear, and anyone else of the family who wrote about it. */
  async teamWrote({ id, projectId }: DesignRow, versionId: string): Promise<void> {
    const who = async () => {
      const [family, approvers, authors] = await Promise.all([
        this.records.familyOf(projectId),
        this.approvers.of([projectId]),
        this.comments.authors(threadOf(versionId)),
      ]);
      const signedIn = approvers.filter(({ isActive }) => isActive).map(({ userId }) => userId);
      const inIt = new Set([...signedIn, ...authors]);
      const people = family.map((person) => person.id).filter((userId) => inIt.has(userId));
      return this.notToldYet(people, "design.message", id);
    };
    const design = { entityType: "design_item", entityId: id };
    await this.sender.tell(who, "design.message", design, FAILURE);
  }

  private notToldYet(userIds: readonly string[], key: string, entityId: string) {
    return this.sender.notToldSince(userIds, key, entityId, new Date(Date.now() - TOGETHER_MS));
  }

  /** Whoever can still open the wedding because they are on it; the owner may be a Super Admin, on no team. */
  private async teamAnd(projectId: string, ownerUserId: string): Promise<ReadonlySet<string>> {
    const seats = await this.records.teamsOf([projectId]);
    return new Set([ownerUserId, ...seats.map(({ id }) => id)]);
  }
}
