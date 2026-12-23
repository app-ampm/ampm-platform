import { Injectable } from "@nestjs/common";
import {
  errors,
  type BudgetAskRequest,
  type BudgetCorrectionRequest,
  type BudgetLineInternalView,
} from "@ampm/core";
import { budgetReach, canCorrectApprovedAmount, type PolicyPrincipal } from "@ampm/policy";

import { moneyToDecimalString, toClientMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests, type ApprovalTerms } from "../approvals/approval-requests.service.js";
import { BudgetChanges } from "./budget-changes.service.js";
import { BudgetLinesRepository, type BudgetLineRow } from "./budget-lines.repository.js";
import { toTeamLine } from "./budget-lines.view.js";
import type { LineOnWedding } from "./budget-reads.service.js";
import { BudgetVersionsRepository } from "./budget-versions.repository.js";
import { BudgetWrites, type HeldBudget } from "./budget-writes.service.js";

const RECORD = "budget_line";

/** AMPM asks, whichever of its roles may: every line of a wedding is within reach of them all. */
const EVERY_LINE = { all: true, sides: [] } as const;

/** Refuses an amount that is a vendor's to change: their price, asked about or agreed, is in their proposal. */
function assertNoVendorsPrice(row: BudgetLineRow): void {
  const { title, vendorsAsked, vendorProposal } = toTeamLine(row);
  const [asked] = vendorsAsked;
  if (asked) {
    throw errors.conflict(
      `The family is deciding on ${asked.vendorName}’s proposal for “${title}”. Wait for their answer, or take the proposal back.`,
    );
  }
  if (!vendorProposal?.isStanding) return;
  throw errors.conflict(
    `The family said yes to “${title}” in ${vendorProposal.vendorName}’s proposal. Send them a new version of it instead.`,
  );
}

/** A line as the family can be asked about it: it has an amount, and one they have not agreed to already. */
function amountToAsk(row: BudgetLineRow) {
  const { status, title, estimateAmount, approvedAmount } = row;
  if (status === "proposed") throw errors.conflict(`The family is deciding on “${title}” already`);
  if (status !== "draft" && status !== "approved") {
    throw errors.conflict(`“${title}” is under contract, so its amount is settled`);
  }
  assertNoVendorsPrice(row);
  if (estimateAmount === null) throw errors.conflict(`Give “${title}” an amount first`);
  if (approvedAmount?.equals(estimateAmount)) {
    throw errors.conflict(`The family has approved this amount for “${title}” already`);
  }
  return estimateAmount;
}

/** What the family approved for a line, where this person may put it right; refuses them when it is not to be. */
function correctable(caller: PolicyPrincipal, row: BudgetLineRow): Prisma.Decimal {
  if (!canCorrectApprovedAmount(caller)) {
    throw errors.conflict(
      "What the family approved is locked. Ask them about a new amount, or ask Finance to correct this one.",
    );
  }
  if (row.approvedAmount === null) {
    throw errors.conflict("The family has not approved an amount for this line yet");
  }
  if (row.status === "proposed") {
    throw errors.conflict("The family is deciding on a new amount for this line");
  }
  return row.approvedAmount;
}

/**
 * The family's yes to a line of the budget, which is what locks its amount (AC-36.2, D-322). AMPM asks about
 * the planned amount as it then stands, and keeps those words and that figure as a version of the line, so
 * what the family said yes to is known whatever becomes of it. An amount they agreed to stands until they
 * agree to another; only Finance corrects one without asking, and the audit log says that it did.
 */
@Injectable()
export class BudgetApprovals {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
    private readonly versions: BudgetVersionsRepository,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
    private readonly changes: BudgetChanges,
  ) {}

  /** Asks about all of these lines or, when one cannot be asked about, about none. */
  async ask(
    principal: Principal,
    access: Access,
    projectId: string,
    { lineIds, answerBy }: BudgetAskRequest,
  ): Promise<void> {
    const actorId = staffId(principal);
    const versionIds = await this.writes.on(principal, access, projectId, async (held) => {
      const rows = await this.writes.these(held, lineIds, EVERY_LINE);
      const priced = rows.map((row) => ({ row, amount: amountToAsk(row) }));
      const budget = await this.lines.list(projectId, EVERY_LINE, held.tx);
      const asked = new Map(priced.map(({ row, amount }) => [row.id, toClientMoney(amount)]));
      await this.changes.assertMayAsk(principal, budget, asked);
      const terms = await this.requests.terms(projectId, RECORD, { answerBy, lastDay: null });
      const ids: string[] = [];
      for (const { row, amount } of priced) {
        ids.push(await this.put(held, row, amount, { terms, actorId }));
      }
      return ids;
    });
    await this.notices.askedTogether(
      projectId,
      versionIds.map((recordId) => ({ recordType: RECORD, recordId })),
    );
  }

  /** Takes the question back while nobody has settled it: the line is the team's to change again. */
  async takeBack(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
  ): Promise<BudgetLineInternalView> {
    const actorId = staffId(principal);
    return this.writes.on(principal, access, projectId, async (held) => {
      const row = await this.writes.line(held, lineId, EVERY_LINE);
      const approvalId = row.versions[0]?.approvalId;
      if (row.status !== "proposed" || !approvalId) {
        throw errors.conflict("The family is not being asked about this line");
      }
      await this.requests.end([approvalId], "closed", actorId, held.tx);
      const status = row.approvedAmount === null ? "draft" : "approved";
      if (!(await this.lines.settle(lineId, { status }, actorId, held.tx))) {
        throw errors.conflict("The family answered a moment ago. Look again");
      }
      const images = { before: { status: row.status }, after: { status } };
      await this.writes.record(held, { action: "update", entityId: lineId, ...images });
      return toTeamLine(await this.writes.line(held, lineId, EVERY_LINE));
    });
  }

  /** Finance puts right an amount the family approved, and says why. Anyone else is told it is locked (409). */
  async correct(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
    { approved, reason }: BudgetCorrectionRequest,
  ): Promise<BudgetLineInternalView> {
    const caller = toPolicyPrincipal(principal);
    const corrected = await this.writes.on(principal, access, projectId, async (held) => {
      const row = await this.writes.line(held, lineId, budgetReach(caller, "update", projectId));
      const stood = correctable(caller, row);
      const approvedAmount = moneyToDecimalString(approved);
      if (stood.equals(approvedAmount)) return toTeamLine(row);
      // The plan was what they agreed to, so it is put right with it; one the team has moved since stays theirs.
      const planned = row.estimateAmount?.equals(stood) ? { estimateAmount: approvedAmount } : {};
      const settled = { approvedAmount, ...planned };
      const actorId = staffId(principal);
      const changed = await this.changes.write(
        { projectId, lineId, approved, changedByUserId: actorId },
        () => this.lines.update(lineId, settled, actorId, held.tx),
        held.tx,
      );
      await this.writes.record(held, {
        action: "update",
        entityId: lineId,
        before: { approvedAmount: stood.toFixed(2) },
        after: { ...settled, override: true, reason },
      });
      return toTeamLine(changed);
    });
    await this.changes.announce(projectId);
    return corrected;
  }

  /** Keeps the line as it stands as a version, asks about that, and marks the line as waiting. */
  private async put(
    held: HeldBudget,
    row: BudgetLineRow,
    amount: Prisma.Decimal,
    { terms, actorId }: { readonly terms: ApprovalTerms; readonly actorId: string },
  ): Promise<string> {
    const { projectId, tx } = held;
    const [last] = row.versions;
    const versionNumber = (last?.versionNumber ?? 0) + 1;
    const { title, description } = row;
    const version = { budgetLineId: row.id, versionNumber, title, description, amount };
    const { id: recordId } = await this.versions.create(version, actorId, tx);
    // A version they said no to gives way at once; the one they said yes to stands until their next yes.
    const replaces = last && last.approvalId !== row.approvalId ? last.approvalId : null;
    if (replaces !== null) await this.requests.end([replaces], "replaced", actorId, tx);
    const ask = { projectId, recordType: RECORD, recordId, versionNumber, replaces } as const;
    const request = { ...ask, requestedByUserId: actorId };
    const approvalId = await this.requests.open(request, terms, actorId, tx);
    await this.versions.askedBy(recordId, approvalId, tx);
    await this.lines.update(row.id, { status: "proposed", clientVisible: true }, actorId, tx);
    await this.writes.record(held, {
      action: "share",
      entityId: row.id,
      before: { status: row.status, clientVisible: row.clientVisible },
      after: { status: "proposed", clientVisible: true, versionNumber, amount: amount.toFixed(2) },
    });
    return recordId;
  }
}
