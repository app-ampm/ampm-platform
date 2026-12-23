import { Injectable } from "@nestjs/common";
import {
  errors,
  type ApprovalCounts,
  type ApprovalDecisionRequest,
  type ApprovalListQuery,
  type ClientApproval,
  type ClientApprovalList,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import { entitlementGate } from "../../policy/entitlement-gate.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { approvesFor, WeddingApprovers } from "../../policy/wedding-approvers.js";
import { familyWeddingsWhere, weddingAccess } from "../../policy/wedding-state.js";
import { ApprovalAnswers } from "./approval-answers.service.js";
import { ApprovalRegistry, recordOf } from "./approval-registry.js";
import { ApprovalsRepository, type ApprovalRow } from "./approvals.repository.js";
import { toClientApproval } from "./approvals.view.js";

/** Whether this reader may answer it now. */
function canDecide(principal: Principal, row: ApprovalRow, userId: string): boolean {
  return (
    row.status === "submitted" &&
    approvesFor(principal, row.projectId) &&
    weddingAccess(row.project, new Date()) === "active" &&
    row.decisions.every(({ approver }) => approver.id !== userId)
  );
}

/**
 * A family's own approvals (CP-35, AC-09.4): everyone on the wedding reads them, and those AMPM lets approve
 * for it answer, each for themselves. Another wedding's is the 404 of one that is not there. A demo prospect
 * has none to read (permission-matrix §6).
 */
@Injectable()
export class ClientApprovalsService {
  constructor(
    private readonly approvals: ApprovalsRepository,
    private readonly answers: ApprovalAnswers,
    private readonly registry: ApprovalRegistry,
    private readonly approvers: WeddingApprovers,
    private readonly gate: ClientWeddingGate,
  ) {}

  async list(principal: Principal, query: ApprovalListQuery): Promise<ClientApprovalList> {
    const { userId, scope } = this.family(principal);
    const { rows, nextCursor } = await this.approvals.list(scope, query);
    return { items: await this.views(principal, userId, rows), nextCursor };
  }

  /** How many wait for them and how many they have decided, on every wedding they still read. */
  counts(principal: Principal): Promise<ApprovalCounts> {
    return this.approvals.counts(this.family(principal).scope);
  }

  async get(principal: Principal, id: string): Promise<ClientApproval> {
    const { userId } = this.family(principal);
    const [view] = await this.views(principal, userId, [await this.own(principal, id)]);
    if (!view) throw errors.notFound();
    return view;
  }

  /** Those of these approvals the caller's family may read, in the order they are named. */
  async ofRecords(principal: Principal, approvalIds: readonly string[]): Promise<ClientApproval[]> {
    if (approvalIds.length === 0) return [];
    const { userId, scope } = this.family(principal);
    return this.views(principal, userId, await this.approvals.named(approvalIds, scope));
  }

  /** What a family is asked about the version it reads; a sample wedding's question is nobody's to answer. */
  async about(principal: Principal, approvalId: string | null): Promise<ClientApproval | null> {
    if (principal.type !== "client" || approvalId === null) return null;
    const [approval] = await this.ofRecords(principal, [approvalId]);
    return approval ?? null;
  }

  async decide(
    principal: Principal,
    id: string,
    request: ApprovalDecisionRequest,
  ): Promise<ClientApproval> {
    await this.answer(principal, await this.own(principal, id), request);
    return this.get(principal, id);
  }

  /**
   * One of the family answers an approval they reached through its record (a hotel proposal's own page). The
   * record's service has shown it is theirs; whether they may decide for the wedding is asked here.
   */
  async answerFor(
    principal: Principal,
    approvalId: string,
    request: ApprovalDecisionRequest,
  ): Promise<void> {
    const row = await this.approvals.find(approvalId, {});
    if (!row) throw errors.notFound();
    await this.answer(principal, row, request);
  }

  private async answer(
    principal: Principal,
    row: ApprovalRow,
    { decision, comment }: ApprovalDecisionRequest,
  ): Promise<void> {
    if (principal.type !== "client" || !approvesFor(principal, row.projectId)) {
      throw errors.forbidden("Only the people who approve for this wedding can answer this");
    }
    await this.gate.assertWritable(principal, "wedding_workspace", row.projectId);
    const { projectId } = row;
    const policy = toPolicyPrincipal(principal);
    if (
      row.status === "submitted" &&
      !canTransition(policy, "approval", "submitted", decision, { projectId })
    ) {
      throw errors.forbidden();
    }
    await this.answers.give(row, {
      approverUserId: principal.userId,
      decision,
      comment,
      recordedOnBehalfBy: null,
      evidenceDocumentId: null,
    });
  }

  private async views(
    principal: Principal,
    userId: string,
    rows: readonly ApprovalRow[],
  ): Promise<ClientApproval[]> {
    const [records, approvers] = await Promise.all([
      this.registry.describe(rows),
      this.approvers.of(rows.map(({ projectId }) => projectId)),
    ]);
    return rows.map((row) =>
      toClientApproval(row, recordOf(row, records), approvers, canDecide(principal, row, userId)),
    );
  }

  private async own(principal: Principal, id: string): Promise<ApprovalRow> {
    const row = await this.approvals.find(id, this.family(principal).scope);
    if (!row) throw errors.notFound();
    return row;
  }

  /** The caller, and the approvals of the weddings they still read. */
  private family(principal: Principal): { userId: string; scope: Prisma.ApprovalWhereInput } {
    if (principal.type !== "client") throw errors.notFound();
    const { userId } = entitlementGate(principal, "wedding_workspace", false);
    return { userId, scope: { project: familyWeddingsWhere(userId, new Date()) } };
  }
}
