import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestCost,
  type ClientRequestCostRequest,
  type StaffClientRequestDetail,
} from "@ampm/core";
import { canDecideVeryLargeChange } from "@ampm/policy";

import { moneyToDecimalString, toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { BudgetImpact } from "../budget/budget-impact.service.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import {
  ClientRequestsRepository,
  OPEN_REQUEST,
  type RequestPatch,
  type RequestRow,
} from "./client-requests.repository.js";
import { toStaffDetail } from "./client-requests.view.js";
import { RequestAccess } from "./request-access.service.js";
import { readsItsBudget, rightsOver } from "./request-moves.js";

const NOT_COSTED =
  "Only whoever has this request, and reads the wedding’s budget, can say what it costs";

/** What a request is stored with when it costs the family nothing, or nobody has said yet. */
export const NO_COST = { budgetLineId: null, costAmount: null } as const satisfies RequestPatch;

/** A stored cost as the audit log keeps it. */
const costOf = ({ budgetLineId, costAmount }: RequestRow) => ({
  budgetLineId,
  costAmount: costAmount?.toFixed(2) ?? null,
});

/** Why nobody says what this request costs, or not this person. */
function refusal({ requestType, status }: RequestRow): Error {
  if (requestType !== "change_request") return errors.conflict("Only a change has a cost");
  if (!OPEN_REQUEST.includes(status)) {
    return errors.conflict("This request is answered, so its cost stays as it was");
  }
  return errors.forbidden(NOT_COSTED);
}

/**
 * What a change a family asks for would cost them (TW-42, AC-29.2, D-327): so much more or less on one line of
 * their budget. Saying yes to one beyond the limits is a large change of the wedding, and beyond the higher one
 * only a Super Admin says it. The budget itself does not move: the family is asked for the new amount there.
 */
@Injectable()
export class RequestCosts {
  constructor(
    private readonly access: RequestAccess,
    private readonly requests: ClientRequestsRepository,
    private readonly budget: BudgetImpact,
    private readonly changes: LargeChanges,
  ) {}

  /** A request as this member of the team reads it, with what they may do with it now. */
  async detail(principal: Principal, row: RequestRow): Promise<StaffClientRequestDetail> {
    const caller = toPolicyPrincipal(principal);
    const cost = await this.of(row);
    return toStaffDetail(row, {
      cost: readsItsBudget(caller, row) ? cost : null,
      can: rightsOver(caller, row, cost),
    });
  }

  /** What it would cost, against the budget as it stands; null when nobody said, or its line was taken off. */
  async of(row: RequestRow, tx?: Prisma.TransactionClient): Promise<ClientRequestCost | null> {
    const { projectId, budgetLine: line, costAmount } = row;
    if (!line || line.deletedAt !== null || costAmount === null) return null;
    const amount = toClientMoney(costAmount);
    const standing = await this.budget.of({ projectId, lineId: line.id, amount }, tx);
    return { line: { id: line.id, title: line.title }, amount, ...standing };
  }

  /** Says what it would cost, or that it costs nothing after all, while AMPM still has to answer it. */
  async set(
    principal: Principal,
    id: string,
    { cost }: ClientRequestCostRequest,
  ): Promise<StaffClientRequestDetail> {
    const caller = toPolicyPrincipal(principal);
    const changed = await this.access.change(principal, id, async (row, tx) => {
      if (!rightsOver(caller, row, null).canCost) throw refusal(row);
      if (cost && !(await this.budget.line(row.projectId, cost.lineId, tx))) {
        const message = "Choose a line of this wedding’s budget";
        throw errors.validation([{ path: "cost.lineId", message }]);
      }
      const patch = cost
        ? { budgetLineId: cost.lineId, costAmount: moneyToDecimalString(cost.amount) }
        : NO_COST;
      const after = await this.requests.update(id, patch, staffId(principal), tx);
      await this.access.record(row, { before: costOf(row), after: costOf(after) }, tx);
      return after;
    });
    return this.detail(principal, changed);
  }

  /** Before AMPM says yes to a change: refuses one that only a Super Admin decides. */
  async assertMayAccept(
    principal: Principal,
    row: RequestRow,
    tx: Prisma.TransactionClient,
  ): Promise<ClientRequestCost | null> {
    const cost = await this.of(row, tx);
    if (!cost?.needsSuperAdmin || canDecideVeryLargeChange(toPolicyPrincipal(principal))) {
      return cost;
    }
    throw errors.forbidden(
      `This moves the whole budget by ${cost.ofTotal}%. Only a Super Admin can say yes to it.`,
    );
  }

  /** AMPM said yes to it: beyond the limits, everyone it touches looks again. */
  async accepted(
    { id, projectId, title, number }: RequestRow,
    cost: ClientRequestCost | null,
    changedByUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (!cost?.isLarge) return;
    const { line, amount } = cost;
    const facts = { kind: "client_request", request: { id, title, number }, line, amount } as const;
    await this.changes.note({ projectId, facts, changedByUserId }, tx);
  }

  announce(projectId: string): Promise<void> {
    return this.changes.announce(projectId);
  }
}
