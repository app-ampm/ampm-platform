import { Injectable } from "@nestjs/common";
import {
  errors,
  type BudgetFromProposalRequest,
  type BudgetLineInternalView,
  type BudgetProposalList,
} from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import {
  AcceptedProposalsRepository,
  type AcceptedProposal,
} from "../consultancy/accepted-proposals.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { BudgetLinesRepository, type BudgetLineData } from "./budget-lines.repository.js";
import { toTeamLine } from "./budget-lines.view.js";
import { BudgetWrites } from "./budget-writes.service.js";

/** The most a line's description holds. */
const DESCRIPTION_MAX = 10_000;

/** A proposal as a line of the budget: the hotel at its price, for the whole wedding. */
const asLine = (proposal: AcceptedProposal, categoryId: string): BudgetLineData => ({
  categoryId,
  functionId: null,
  title: proposal.hotel.name,
  description: proposal.covers.join("\n").slice(0, DESCRIPTION_MAX) || null,
  estimateAmount: proposal.clientTotalAmount.toFixed(2),
  side: "hotel",
  internalCostEstimate: proposal.internalTotalAmount.toFixed(2),
  internalNotes: null,
});

/**
 * Hotels' proposals as lines of the budget (TW-36, D-323). The family agreed to the price when they accepted
 * the proposal, so its line starts out approved at it and they are not asked twice; what it costs AMPM comes
 * from the proposal too. Each proposal makes one line, once.
 */
@Injectable()
export class BudgetProposals {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
    private readonly accepted: AcceptedProposalsRepository,
  ) {}

  /** Those the budget does not have yet. */
  async list(principal: Principal, access: Access, projectId: string): Promise<BudgetProposalList> {
    await this.records.require(principal, access, projectId);
    const proposals = await this.accepted.on(projectId);
    const used = await this.lines.madeFrom(proposals.map(({ id }) => id));
    return {
      items: proposals
        .filter(({ id }) => !used.has(id))
        .map(({ id, hotel, versionNumber, clientTotalAmount, decidedAt }) => ({
          id,
          hotel,
          versionNumber,
          amount: toClientMoney(clientTotalAmount),
          acceptedAt: decidedAt?.toISOString() ?? null,
        })),
    };
  }

  add(
    principal: Principal,
    access: Access,
    projectId: string,
    { proposalId, categoryId }: BudgetFromProposalRequest,
  ): Promise<BudgetLineInternalView> {
    return this.writes.on(principal, access, projectId, async (held) => {
      const proposals = await this.accepted.on(projectId, held.tx);
      const proposal = proposals.find(({ id }) => id === proposalId);
      if (!proposal) throw errors.notFound();
      if ((await this.lines.madeFrom([proposalId], held.tx)).has(proposalId)) {
        throw errors.conflict(`${proposal.hotel.name} is in the budget already`);
      }
      await this.writes.assertRoom(held);
      await this.writes.assertCategory(held, categoryId);
      const line = {
        ...asLine(proposal, categoryId),
        status: "approved",
        approvedAmount: proposal.clientTotalAmount.toFixed(2),
        reviewedAmount: proposal.clientTotalAmount.toFixed(2),
        clientVisible: true,
        hotelProposalId: proposalId,
      } as const;
      const row = await this.lines.create(projectId, line, staffId(principal), held.tx);
      await this.writes.record(held, { action: "create", entityId: row.id, after: line });
      return toTeamLine(row);
    });
  }
}
