import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import type { ApprovalOutcome } from "../approvals/approval-registry.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { BudgetVendorPrices } from "../budget/budget-vendor-prices.service.js";
import {
  VendorOptionsRepository,
  type VendorAnswer,
  type VendorOptionRow,
} from "../vendors/options/vendor-options.repository.js";
import { VendorProposalSharing } from "./vendor-proposal-sharing.service.js";
import {
  VendorProposalsRepository,
  type VendorProposalRow,
} from "./vendor-proposals.repository.js";

type Tx = Prisma.TransactionClient;

/** The family's answer as the vendor keeps it: a yes to its price is a yes to it. */
const answerOf = (
  { versionNumber }: VendorProposalRow,
  { comment, approverUserId, recordedBy }: ApprovalOutcome,
): VendorAnswer => {
  // An answer AMPM wrote down says what it stands on; the paper itself is with the approval.
  const note = `They said yes to version ${versionNumber} of the proposal`;
  return {
    decision: "selected",
    comment: comment ?? (recordedBy === null ? null : note),
    decidedBy: approverUserId,
    recordedBy,
    evidenceDocumentId: null,
  };
};

/**
 * What a wedding's family says yes to when it approves a vendor's proposal (AC-07.1, AC-09.2, D-332), all in the
 * answer's own transaction: the version is the agreed one and never changes again, the vendor is chosen, and the
 * price is on its line of the budget. The others they were choosing between for the same line are asked about no more.
 */
@Injectable()
export class VendorProposalYes {
  constructor(
    private readonly proposals: VendorProposalsRepository,
    private readonly options: VendorOptionsRepository,
    private readonly prices: BudgetVendorPrices,
    private readonly sharing: VendorProposalSharing,
    private readonly requests: ApprovalRequests,
    private readonly audit: AuditService,
  ) {}

  /** The caller holds the wedding and the vendor. */
  async settle(row: VendorProposalRow, outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const { projectId, vendorAssignmentId, budgetLineId, approvalId } = row;
    if (budgetLineId === null || approvalId === null) throw errors.notFound();
    const actorId = outcome.recordedBy ?? outcome.approverUserId;
    const held = { projectId, tx };
    await this.replaceAgreed(row, approvalId, actorId, tx);
    const answered = { decidedAt: new Date(), decidedBy: outcome.approverUserId };
    await this.sharing.move(held, row, { status: "accepted", ...answered }, actorId);
    await this.choose(row, outcome, tx);
    await this.prices.agree(
      {
        projectId,
        lineId: budgetLineId,
        approvedAmount: row.clientAmount,
        approvalId,
        vendorAssignmentId,
        internalCostEstimate: row.internalCost,
        approverUserId: outcome.approverUserId,
        actorId,
      },
      tx,
    );
    const others = await this.proposals.list({ projectId, budgetLineId, status: "shared" }, tx);
    for (const other of others) await this.sharing.close(held, other, "superseded", actorId);
  }

  /** The version they said yes to before this one, and one of a vendor the wedding let go, on the same line. */
  private async replaceAgreed(
    { projectId, vendorAssignmentId, budgetLineId }: VendorProposalRow,
    approvalId: string,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const agreed = await this.proposals.list({ projectId, status: "accepted" }, tx);
    const over = agreed.filter(
      (row) => row.vendorAssignmentId === vendorAssignmentId || row.budgetLineId === budgetLineId,
    );
    for (const row of over) {
      if (row.approvalId !== null) {
        await this.requests.giveWay(row.approvalId, approvalId, actorId, tx);
      }
      await this.sharing.move({ projectId, tx }, row, { status: "superseded" }, actorId);
    }
  }

  private async choose(row: VendorProposalRow, outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const option = await this.options.find(row.projectId, row.vendorAssignmentId, tx);
    if (!option || !isUndecided(option)) return;
    const answer = answerOf(row, outcome);
    await this.options.answer(option.id, answer, "selected", tx);
    await this.audit.record(
      {
        action: "approve",
        entityType: "vendor_assignment",
        entityId: option.id,
        projectId: option.projectId,
        before: { status: option.status, decision: option.clientDecision },
        after: {
          status: "selected",
          decision: answer.decision,
          decidedBy: answer.decidedBy,
          recordedBy: answer.recordedBy,
          proposalId: row.id,
        },
        maskImages: false,
      },
      tx,
    );
  }
}

const isUndecided = ({ status }: VendorOptionRow): boolean =>
  status === "option" || status === "shortlisted";
