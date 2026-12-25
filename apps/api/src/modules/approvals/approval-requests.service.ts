import { Injectable } from "@nestjs/common";
import {
  errors,
  requiredDecisions,
  type ApprovalRecordType,
  type ApprovalStatus,
} from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalRepository } from "../../policy/principal.repository.js";
import { WeddingApprovers } from "../../policy/wedding-approvers.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import { ConfigService } from "../admin/config/config.service.js";
import { chosenDay, usualDay, type LateWords } from "./approval-days.js";
import { ApprovalsRepository } from "./approvals.repository.js";

/** What the family is asked, for one exact version of a record. */
export interface ApprovalAsk {
  readonly projectId: string;
  readonly recordType: ApprovalRecordType;
  readonly recordId: string;
  readonly versionNumber: number;
  readonly requestedByUserId: string;
  /** The approval of the version this one replaces; null for the first. */
  readonly replaces: string | null;
}

/** How long the family has, and how many of them must say yes, settled before anything is written. */
export interface ApprovalTerms {
  readonly answerBy: Date;
  readonly requiredDecisions: number;
}

/** The days an ask is bound by: the one AMPM chose, and the last one the record itself stands. */
interface AskDays {
  readonly answerBy?: string | undefined;
  readonly lastDay: Date | null;
  /** What is said of a day after it, for a record that is no offer. */
  readonly late?: LateWords;
}

/** What ends an approval, and the ones it ends. */
const ENDS = {
  replaced: ["draft", "submitted", "revision_requested", "approved", "rejected"],
  closed: ["draft", "submitted"],
} as const satisfies Record<string, readonly ApprovalStatus[]>;

const NOBODY_YET =
  "Nobody from the family can approve yet. Add them under People on the wedding, then share this.";
const TOO_FEW =
  "Two people from the family must say yes, and only one can approve. Add the other under People on the wedding.";

/** Two people asking about one record at once: the index lets the first through, and this tells the other. */
function asConflict(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw errors.conflict("The family has just been asked about this; reload and look again");
  }
  throw error;
}

/**
 * Refuses staff (409) a change to a wedding that is on hold or closed: its approvals are paused
 * (permission-matrix §7).
 *
 * @example
 * assertWeddingOpen(row.project, new Date());
 */
export function assertWeddingOpen(
  wedding: Parameters<typeof weddingAccess>[0],
  now: Date = new Date(),
): void {
  const access = weddingAccess(wedding, now);
  if (access === "on_hold") {
    throw errors.conflict("This wedding is on hold. Start it again first.");
  }
  if (access !== "active") throw errors.conflict("This wedding is closed");
}

/**
 * Asking a wedding's family to decide, and taking the question back (data-model §11, D-317). The module that
 * owns the record asks as part of its own change (a proposal is shared), so its permission is the one that
 * was checked, and the two are written together or not at all. A new version ends the approval of the old
 * one, answered or not, and a record that is closed ends its own.
 */
@Injectable()
export class ApprovalRequests {
  constructor(
    private readonly approvals: ApprovalsRepository,
    private readonly approvers: WeddingApprovers,
    private readonly weddings: PrincipalRepository,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  /**
   * What an ask would be bound by, once it is known the family can answer: refuses (409) a wedding that is
   * on hold or closed, or whose family has too few people who may approve, and (400) a day that cannot be.
   */
  async terms(
    projectId: string,
    recordType: ApprovalRecordType,
    { answerBy, lastDay, late }: AskDays,
    now: Date = new Date(),
  ): Promise<ApprovalTerms> {
    const usual = await this.usualTerms(recordType, lastDay, now);
    const [wedding] = await this.weddings.weddingStates([projectId]);
    if (!wedding) throw errors.notFound();
    assertWeddingOpen(wedding, now);
    const { length: approvers } = await this.approvers.of([projectId]);
    if (approvers < usual.requiredDecisions) {
      throw errors.conflict(approvers === 0 ? NOBODY_YET : TOO_FEW);
    }
    if (answerBy === undefined) return usual;
    return { ...usual, answerBy: chosenDay(answerBy, lastDay, now, late) };
  }

  /** The settings' own terms, for a question the family already had before the wedding was made. */
  async usualTerms(
    recordType: ApprovalRecordType,
    lastDay: Date | null,
    now: Date = new Date(),
  ): Promise<ApprovalTerms> {
    const policy = await this.config.get("approvals.policy");
    return {
      requiredDecisions: requiredDecisions(policy, recordType),
      answerBy: usualDay(policy.answerWithinDays, lastDay, now),
    };
  }

  /** Asks, inside the record's own change; 409 when it is already being asked. Answers the approval's id. */
  async open(
    { replaces, ...ask }: ApprovalAsk,
    terms: ApprovalTerms,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const requestedAt = new Date();
    const { id } = await this.approvals
      .create({ ...ask, ...terms, requestedAt }, actorId, tx)
      .catch(asConflict);
    if (replaces !== null) await this.approvals.replacedBy(replaces, id, actorId, tx);
    await this.audit.record(
      {
        action: "create",
        entityType: "approval",
        entityId: id,
        projectId: ask.projectId,
        after: { ...ask, ...terms, status: "submitted" },
        maskImages: false,
      },
      tx,
    );
    return id;
  }

  /**
   * Ends approvals inside their record's own change. A version that was `replaced` ends its approval, even
   * one the family answered; a record that `closed` ends only the ones still waiting, and keeps the answers.
   * Take it before the record's own row, as an answer does, so the two never wait on each other.
   */
  async end(
    approvalIds: readonly string[],
    why: keyof typeof ENDS,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (approvalIds.length === 0) return;
    const ended = await this.approvals.supersede(approvalIds, ENDS[why], actorId, tx);
    for (const { id, projectId } of ended) {
      await this.audit.record(
        {
          action: "update",
          entityType: "approval",
          entityId: id,
          projectId,
          after: { status: "superseded", why },
          maskImages: false,
        },
        tx,
      );
    }
  }

  /** A yes that stood until the family said yes to something newer: it ends now, and points at that one. */
  async giveWay(
    approvalId: string,
    replacementId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.end([approvalId], "replaced", actorId, tx);
    await this.approvals.replacedBy(approvalId, replacementId, actorId, tx);
  }
}
