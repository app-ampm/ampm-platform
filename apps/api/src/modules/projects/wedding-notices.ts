import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import type { WeddingPeople } from "./wedding-team.repository.js";

/** A move the wedding's people are told of. */
export type WeddingMoveNotice =
  | "wedding.planning_started"
  | "wedding.approvals_started"
  | "wedding.getting_ready"
  | "wedding.on_hold"
  | "wedding.resumed"
  | "wedding.ready"
  | "wedding.live"
  | "wedding.not_ready"
  | "wedding.not_live"
  | "wedding.closing"
  | "wedding.closed"
  | "wedding.reopened";

/** Moves the family hears nothing of: what is asked of them comes as its own request (D-317). */
const TEAM_ALONE: ReadonlySet<WeddingMoveNotice> = new Set([
  "wedding.approvals_started",
  "wedding.getting_ready",
  "wedding.ready",
  "wedding.live",
  "wedding.not_ready",
  "wedding.not_live",
  "wedding.closing",
  "wedding.reopened",
]);

const FAILURE = "projects.wedding.notice_failed";

/**
 * What the team and the family hear of their weddings (AC-06.1, D-306, D-307, D-309, D-315): in the app,
 * with the push and the email beside it, sent after the change commits. A notice that cannot be queued is
 * logged and never fails the change.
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
    await this.tellOne(projectId, leadUserId, "wedding.lead_given");
  }

  /** Someone was put on the wedding's team; not told when they did it themselves. */
  async joinedTeam(projectId: string, userId: string, actorId: string): Promise<void> {
    if (userId === actorId) return;
    await this.tellOne(projectId, userId, "wedding.team_joined");
  }

  /** One of the family, who signs in already, now has the wedding in their app (D-309). */
  async joinedFamily(projectId: string, userId: string): Promise<void> {
    await this.tellOne(projectId, userId, "wedding.family_joined");
  }

  /**
   * The wedding's status moved: its team is told, less whoever moved it, and its family unless the move is
   * the team's own business (D-307, D-315, D-318).
   * The team's notice has its own key (`<key>.team`), since it says other words.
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
    if (TEAM_ALONE.has(key)) return;
    await this.sender.tell(async () => family, key, subject, FAILURE);
  }

  private tellOne(projectId: string, userId: string, key: string): Promise<void> {
    const subject = { entityType: "wedding_project", entityId: projectId };
    return this.sender.tell(async () => [userId], key, subject, FAILURE);
  }
}
