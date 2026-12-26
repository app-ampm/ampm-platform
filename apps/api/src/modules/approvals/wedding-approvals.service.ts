import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaMidnight,
  openKeys,
  type ApprovalRecordType,
  type ApprovalReminderResult,
  type ApprovalStatus,
  type KeyApprovalState,
  type WeddingApprovalStanding,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalRepository } from "../../policy/principal.repository.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingApprovers } from "../../policy/wedding-approvers.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ApprovalNotices } from "./approval-notices.js";
import { assertWeddingOpen } from "./approval-requests.service.js";
import { ApprovalsRepository } from "./approvals.repository.js";

type Asked = readonly {
  readonly recordType: ApprovalRecordType;
  readonly status: ApprovalStatus;
}[];

/**
 * How one kind of record stands on a wedding, from the approvals its family was asked for. A yes counts once
 * nothing of the kind still waits; a no, or changes asked for, with no yes beside it leaves it open.
 *
 * @example
 * keyState("hotel_proposal", [{ recordType: "hotel_proposal", status: "approved" }]); // "approved"
 */
export function keyState(recordType: ApprovalRecordType, asked: Asked): KeyApprovalState {
  const statuses = asked.filter((row) => row.recordType === recordType).map(({ status }) => status);
  if (statuses.includes("submitted")) return "waiting";
  if (statuses.includes("approved")) return "approved";
  return statuses.length > 0 ? "not_agreed" : "not_asked";
}

const NOBODY_LEFT =
  "Everyone who has signed in has answered. Ask the others to sign in, or write down their answer.";

/**
 * Everything one wedding's family has been asked, taken together (TW-43, D-318): how it stands, whether the
 * key approvals are in, and reminding the family of what still waits.
 */
@Injectable()
export class WeddingApprovals {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ApprovalsRepository,
    private readonly approvers: WeddingApprovers,
    private readonly weddings: PrincipalRepository,
    private readonly notices: ApprovalNotices,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  /** The route has shown the caller reaches this wedding; one that is not there is a 404. */
  async standing(projectId: string): Promise<WeddingApprovalStanding> {
    await this.require(projectId);
    const [counts, keys] = await Promise.all([
      this.approvals.counts({ projectId }),
      this.keys(projectId),
    ]);
    return { counts, keys };
  }

  /** Refuses (409) a wedding whose key approvals are not in yet (permission-matrix §7). */
  async assertKeysIn(projectId: string, tx: Prisma.TransactionClient): Promise<void> {
    if (openKeys({ keys: await this.keys(projectId, tx) }).length === 0) return;
    throw errors.conflict("The family still has a key approval to give. See Approvals.");
  }

  /**
   * One message to each of the family who still has something to answer, whatever the number of things. Once
   * a day at most, and never about what they were only asked today.
   */
  async remind(
    principal: Principal,
    projectId: string,
    now: Date = new Date(),
  ): Promise<ApprovalReminderResult> {
    assertWeddingOpen(await this.require(projectId), now);
    const active = (await this.approvers.of([projectId])).filter(({ isActive }) => isActive);
    if (active.length === 0) {
      throw errors.conflict("Nobody from the family who can answer has signed in yet");
    }
    const actorId = staffId(principal);
    const people = await this.prisma.$transaction(async (tx) => {
      const day = indiaMidnight(now);
      const rows = await this.approvals.claimReminders(projectId, day, { now, actorId }, tx);
      if (rows.length === 0) throw await this.nothingToRemind(projectId);
      const left = active.filter(({ userId }) =>
        rows.some(({ answered }) => !answered.includes(userId)),
      );
      // Refusing here undoes the claim: nobody was reminded.
      if (left.length === 0) throw errors.conflict(NOBODY_LEFT);
      for (const { id } of rows) await this.auditReminder(id, projectId, now, tx);
      return left.map(({ userId }) => userId);
    });
    await this.notices.askedAgain(projectId, people);
    return { reminded: people.length };
  }

  private async nothingToRemind(projectId: string) {
    const { waiting } = await this.approvals.counts({ projectId });
    return errors.conflict(
      waiting === 0
        ? "Nothing is waiting for this family"
        : "They were asked or reminded today already. Try again tomorrow.",
    );
  }

  private async keys(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<WeddingApprovalStanding["keys"]> {
    const { keyRecordTypes } = await this.config.get("approvals.policy");
    const asked = await this.approvals.asked(projectId, tx);
    return keyRecordTypes.map((recordType) => ({ recordType, state: keyState(recordType, asked) }));
  }

  private async require(projectId: string) {
    const [wedding] = await this.weddings.weddingStates([projectId]);
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  private async auditReminder(
    entityId: string,
    projectId: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const after = { remindedAt: now.toISOString() };
    await this.audit.record(
      { action: "update", entityType: "approval", entityId, projectId, after, maskImages: false },
      tx,
    );
  }
}
