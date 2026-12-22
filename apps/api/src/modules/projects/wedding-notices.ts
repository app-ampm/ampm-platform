import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import type { WeddingPeople } from "./wedding-team.repository.js";

/** A move the wedding's people are told of. */
export type WeddingMoveNotice = "wedding.planning_started" | "wedding.on_hold" | "wedding.resumed";

/** The moves the family hears of too: those that change what they can do (D-307). */
const TOLD_TO_FAMILY: ReadonlySet<WeddingMoveNotice> = new Set([
  "wedding.on_hold",
  "wedding.resumed",
]);

const FAILURE = "projects.wedding.notice_failed";

/**
 * What the team and the family hear of their weddings (AC-06.1, D-306, D-307): in the app, with the push and the email beside
 * it, sent after the change commits. A notice that cannot be queued is logged and never fails the change.
 */
@Injectable()
export class WeddingNotices {
  constructor(private readonly sender: NoticeSender) {}

  /**
   * The wedding was given to `leadUserId` to run. No one is told of a wedding they took themselves, or
   * when the lead did not change (undefined).
   *
   * @example
   * await notices.leadGiven(projectId, request.projectLeadUserId, actorId);
   */
  async leadGiven(
    projectId: string,
    leadUserId: string | undefined,
    actorId: string,
  ): Promise<void> {
    if (leadUserId === undefined || leadUserId === actorId) return;
    await this.sender.tell(
      async () => [leadUserId],
      "wedding.lead_given",
      { entityType: "wedding_project", entityId: projectId },
      FAILURE,
    );
  }

  /**
   * The wedding's status moved: its team is told, less whoever moved it, and its family when the move
   * changes what they can do. The team's notice has its own key (`<key>.team`), since it says other words.
   *
   * @example
   * await notices.moved(projectId, "wedding.on_hold", people, actorId);
   */
  async moved(
    projectId: string,
    key: WeddingMoveNotice,
    { team, family }: WeddingPeople,
    actorId: string,
  ): Promise<void> {
    const subject = { entityType: "wedding_project", entityId: projectId };
    const others = team.filter((userId) => userId !== actorId);
    await this.sender.tell(async () => others, `${key}.team`, subject, FAILURE);
    if (!TOLD_TO_FAMILY.has(key)) return;
    await this.sender.tell(async () => family, key, subject, FAILURE);
  }
}
