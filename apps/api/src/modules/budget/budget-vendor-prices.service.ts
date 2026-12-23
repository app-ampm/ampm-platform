import { Injectable } from "@nestjs/common";
import { errors, type VendorProposalPlace, type VendorProposalPlaces } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { BudgetCategoriesRepository } from "./budget-categories.repository.js";
import { BudgetChanges } from "./budget-changes.service.js";
import { BudgetLinesRepository, type BudgetLineRow } from "./budget-lines.repository.js";
import { toTeamLine } from "./budget-lines.view.js";
import {
  BudgetVendorLinesRepository,
  type VendorAgreement,
} from "./budget-vendor-lines.repository.js";
import { BudgetWrites, type HeldBudget } from "./budget-writes.service.js";

/** Whoever shares a vendor's proposal chooses among all of a wedding's lines, by name alone (D-332). */
const EVERY_LINE = { all: true, sides: [] } as const;

/** A vendor's work about to be put to a family, as the budget needs it. */
export interface VendorAsk {
  readonly vendorAssignmentId: string;
  /** What a new line for it would be called. */
  readonly title: string;
  readonly functionId: string | null;
  readonly amount: Prisma.Decimal;
}

/** The family's yes to a vendor's price: which line it is for, and whose words it was. */
export interface VendorYes extends VendorAgreement {
  readonly projectId: string;
  readonly lineId: string;
  readonly approverUserId: string;
  /** Who wrote it down: the family themselves, or AMPM for them. */
  readonly actorId: string;
}

/** The vendor of the wedding whose price is the line's; null when the wedding has let that vendor go. */
function agreedWith(row: BudgetLineRow): VendorProposalPlaces["lines"][number]["agreedWith"] {
  const { vendorProposal } = toTeamLine(row);
  if (!vendorProposal?.isStanding) return null;
  return { optionId: vendorProposal.optionId, vendorName: vendorProposal.vendorName };
}

/** Why a vendor's price cannot be for this line now; null when it can. */
function whyNot({ title, side, status }: BudgetLineRow): string | null {
  if (side === "hotel") return `“${title}” is bought from a hotel. Choose another line.`;
  if (status === "proposed") {
    return `The family is deciding on “${title}” in the budget. Wait for their answer, or take that question back.`;
  }
  if (status === "draft" || status === "approved") return null;
  return `“${title}” is under contract, so its amount is settled. Choose another line.`;
}

/**
 * The budget's side of a vendor's proposal (AC-09.2, D-332): the line its price is for while the family decides, and
 * that price on the line once they say yes. Alternatives share a line, so a choice between three photographers is in
 * the budget once. A line the proposal needs is added as planned, and nobody sees it before the family's yes.
 */
@Injectable()
export class BudgetVendorPrices {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
    private readonly priced: BudgetVendorLinesRepository,
    private readonly categories: BudgetCategoriesRepository,
    private readonly changes: BudgetChanges,
    private readonly requests: ApprovalRequests,
  ) {}

  /** The lines a vendor's price can be for, in the budget's order, and what a new one can be sorted under. */
  async places(projectId: string): Promise<VendorProposalPlaces> {
    const [rows, categories] = await Promise.all([
      this.lines.list(projectId, EVERY_LINE),
      this.categories.list(),
    ]);
    return {
      lines: rows
        .filter((row) => whyNot(row) === null)
        .map((row) => ({
          id: row.id,
          title: row.title,
          categoryName: row.category.name,
          functionId: row.functionId,
          isDeciding: row.vendorProposals.length > 0,
          agreedWith: agreedWith(row),
        })),
      categories: categories
        .filter(({ isActive }) => isActive)
        .map(({ id, name }) => ({ id, name })),
    };
  }

  /**
   * The line this price is for: one the budget has, or a new one. Refuses one that cannot take it, and a price that
   * moves the whole budget further than this person may ask for. The caller holds the wedding.
   */
  async place(
    principal: Principal,
    held: HeldBudget,
    place: VendorProposalPlace,
    ask: VendorAsk,
  ): Promise<string> {
    const { id } =
      "lineId" in place
        ? await this.open(held, place.lineId, ask)
        : await this.add(held, place.categoryId, ask, staffId(principal));
    const budget = await this.lines.list(held.projectId, EVERY_LINE, held.tx);
    await this.changes.assertMayAsk(principal, budget, new Map([[id, toClientMoney(ask.amount)]]));
    return id;
  }

  /**
   * Writes the price they agreed to on the line. The approval behind its last amount, if any, gives way. The caller
   * holds the wedding, so nothing of the budget changes meanwhile.
   */
  async agree(yes: VendorYes, tx: Prisma.TransactionClient): Promise<void> {
    const { projectId, lineId, approverUserId, actorId, ...agreement } = yes;
    const line = await this.lines.find(projectId, lineId, EVERY_LINE, tx);
    if (!line || whyNot(line) !== null) throw errors.conflict(CHANGING);
    const change = {
      projectId,
      lineId,
      approved: toClientMoney(agreement.approvedAmount),
      changedByUserId: approverUserId,
    };
    const save = async (): Promise<void> => {
      if (!(await this.priced.agree(lineId, agreement, actorId, tx)))
        throw errors.conflict(CHANGING);
    };
    await this.changes.write(change, save, tx);
    if (line.approvalId !== null) {
      await this.requests.giveWay(line.approvalId, agreement.approvalId, actorId, tx);
    }
    await this.writes.record(
      { projectId, tx },
      {
        action: "approve",
        entityId: lineId,
        before: {
          status: line.status,
          approvedAmount: line.approvedAmount?.toFixed(2) ?? null,
          estimateAmount: line.estimateAmount?.toFixed(2) ?? null,
        },
        after: {
          status: "approved",
          approvedAmount: agreement.approvedAmount.toFixed(2),
          approvalId: agreement.approvalId,
          vendorAssignmentId: agreement.vendorAssignmentId,
        },
      },
    );
  }

  /** Once a yes is saved: a large change it made is told to those it touches (D-327). */
  announce(projectId: string): Promise<void> {
    return this.changes.announce(projectId);
  }

  private async open(
    held: HeldBudget,
    lineId: string,
    { vendorAssignmentId }: VendorAsk,
  ): Promise<BudgetLineRow> {
    const row = await this.lines.find(held.projectId, lineId, EVERY_LINE, held.tx);
    if (!row) throw errors.validation([{ path: "budget", message: "Choose a line of the budget" }]);
    const refusal = whyNot(row);
    if (refusal !== null) throw errors.conflict(refusal);
    const agreed = agreedWith(row);
    if (agreed && agreed.optionId !== vendorAssignmentId) {
      throw errors.conflict(
        `The family said yes to ${agreed.vendorName} for “${row.title}”. Take that vendor off the wedding first, or choose another line.`,
      );
    }
    return row;
  }

  private async add(
    held: HeldBudget,
    categoryId: string,
    { title, functionId, amount }: VendorAsk,
    actorId: string,
  ): Promise<BudgetLineRow> {
    await this.writes.assertRoom(held);
    await this.writes.assertCategory(held, categoryId);
    const line = {
      categoryId,
      functionId,
      title,
      description: null,
      estimateAmount: amount.toFixed(2),
      side: "vendor",
      internalCostEstimate: null,
      internalNotes: null,
    } as const;
    const row = await this.lines.create(held.projectId, line, actorId, held.tx);
    await this.writes.record(held, { action: "create", entityId: row.id, after: line });
    return row;
  }
}

/** Said to the family too, so it names nothing of the team's. */
const CHANGING = "AMPM is changing this part of the budget. Ask them about it, then answer again.";
