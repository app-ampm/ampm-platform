import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalRecord,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { BudgetChanges } from "./budget-changes.service.js";
import { BudgetLinesRepository, type SettledLine } from "./budget-lines.repository.js";
import { BudgetVersionsRepository, type BudgetVersionRow } from "./budget-versions.repository.js";

const FAILURE = "budget.notice_failed";

/**
 * A line of the budget as something a wedding's family approves (D-322): one version of it, with the words and
 * the amount they were asked about. Their yes writes that amount on the line and locks it.
 */
@Injectable()
export class BudgetApprovalSubject implements ApprovalSubject, OnModuleInit {
  readonly recordType = "budget_line";

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly requests: ApprovalRequests,
    private readonly versions: BudgetVersionsRepository,
    private readonly lines: BudgetLinesRepository,
    private readonly changes: BudgetChanges,
    private readonly records: WeddingRecords,
    private readonly sender: NoticeSender,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async describe(versionIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const versions = await this.versions.named(versionIds);
    return new Map(
      versions.map(({ id, title, amount, line }) => [
        id,
        {
          title,
          hotel: null,
          pictureUrl: null,
          amount: toClientMoney(amount),
          opens: { entityType: "budget_line", entityId: line.id },
        },
      ]),
    );
  }

  /** A planned amount stands until AMPM changes it. */
  async lastDay(): Promise<null> {
    return null;
  }

  async assertAnswerable(versionId: string): Promise<void> {
    const { line } = await this.require(versionId);
    if (line.status !== "proposed") {
      throw errors.conflict("AMPM is no longer asking about this line");
    }
  }

  async settle(
    { recordId, decision, approverUserId, recordedBy }: ApprovalOutcome,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const version = await this.require(recordId, tx);
    const { line } = version;
    const actorId = recordedBy ?? approverUserId;
    const settled = settledBy(version, decision === "approved");
    const save = async (): Promise<void> => {
      if (await this.lines.settle(line.id, settled, actorId, tx)) return;
      throw errors.conflict("This line changed a moment ago. Look again");
    };
    if (settled.approvedAmount) {
      const approved = toClientMoney(settled.approvedAmount);
      const { projectId, id: lineId } = line;
      const change = { projectId, lineId, approved, changedByUserId: approverUserId };
      await this.changes.write(change, save, tx);
    } else await save();
    if (settled.approvalId && line.approvalId !== null) {
      await this.requests.giveWay(line.approvalId, settled.approvalId, actorId, tx);
    }
    await this.record(version, settled, tx);
  }

  /** Whoever asked hears of it, and whoever runs the wedding; not the one who wrote the answer down. */
  async announce(outcome: ApprovalOutcome): Promise<void> {
    const version = await this.versions.find(outcome.recordId);
    if (!version) return;
    const { projectId } = version.line;
    const who = async () => {
      const seats = await this.records.teamsOf([projectId]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      const people = new Set([outcome.requestedByUserId, ...leads]);
      return [...people].filter((id) => id !== outcome.recordedBy);
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "budget.answered", wedding, FAILURE);
    await this.changes.announce(projectId);
  }

  private async require(id: string, tx?: Prisma.TransactionClient): Promise<BudgetVersionRow> {
    const version = await this.versions.find(id, tx);
    if (!version) throw errors.notFound();
    return version;
  }

  private async record(
    { line }: BudgetVersionRow,
    { status, approvedAmount }: SettledLine,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const amounts = approvedAmount
      ? {
          before: { approvedAmount: line.approvedAmount?.toFixed(2) ?? null },
          after: { approvedAmount: approvedAmount.toFixed(2) },
        }
      : {};
    await this.audit.record(
      {
        action: approvedAmount ? "approve" : "update",
        entityType: "budget_line",
        entityId: line.id,
        projectId: line.projectId,
        before: { status: line.status, ...amounts.before },
        after: { status, ...amounts.after },
      },
      tx,
    );
  }
}

/** Where an answer leaves the line: a yes sets its amount; anything else leaves the last one they agreed to. */
function settledBy({ amount, approvalId, line }: BudgetVersionRow, isYes: boolean): SettledLine {
  if (!isYes) return { status: line.approvedAmount === null ? "draft" : "approved" };
  if (approvalId === null)
    throw new Error("A version of a budget line was answered but never asked");
  return { status: "approved", approvedAmount: amount, approvalId };
}
