import { Injectable } from "@nestjs/common";
import {
  changeLimits,
  errors,
  type BudgetLineFinanceView,
  type BudgetLineInternalView,
  type ChangeLimits,
  type WeddingBudget,
  type WeddingBudgetFinance,
} from "@ampm/core";
import { budgetReach, costReach, type BudgetReach } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { BudgetLinesRepository, type BudgetLineRow } from "./budget-lines.repository.js";
import { toFinanceLine, toTeamLine } from "./budget-lines.view.js";
import { toFinanceBudget, toTeamBudget } from "./wedding-budget.view.js";

/** One line of one wedding's budget. */
export interface LineOnWedding {
  readonly projectId: string;
  readonly lineId: string;
}

/**
 * A wedding's budget as the team reads it (TW-36, TW-37), in two answers: without AMPM's costs, and with them
 * for those who may know them (AC-36.1). Each holds only the lines its reader reaches, so the hotel team
 * reads what hotels sell and the vendor team what vendors do.
 */
@Injectable()
export class BudgetReads {
  constructor(
    private readonly records: WeddingRecords,
    private readonly lines: BudgetLinesRepository,
    private readonly changes: LargeChanges,
  ) {}

  async budget(principal: Principal, access: Access, projectId: string): Promise<WeddingBudget> {
    await this.records.require(principal, access, projectId);
    const [rows, limits] = await Promise.all([
      this.lines.list(projectId, readReach(principal, projectId)),
      this.limits(),
    ]);
    return toTeamBudget(rows, limits);
  }

  async budgetWithCosts(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingBudgetFinance> {
    await this.records.require(principal, access, projectId);
    const reach = costReach(toPolicyPrincipal(principal), "read", projectId);
    const [rows, limits] = await Promise.all([this.lines.list(projectId, reach), this.limits()]);
    return toFinanceBudget(rows, { limits, readsAll: reach.all });
  }

  async line(
    principal: Principal,
    access: Access,
    at: LineOnWedding,
  ): Promise<BudgetLineInternalView> {
    const reach = readReach(principal, at.projectId);
    return toTeamLine(await this.require(principal, access, at, reach));
  }

  async lineWithCost(
    principal: Principal,
    access: Access,
    at: LineOnWedding,
  ): Promise<BudgetLineFinanceView> {
    const reach = costReach(toPolicyPrincipal(principal), "read", at.projectId);
    return toFinanceLine(await this.require(principal, access, at, reach));
  }

  /** Refuses, as one that is not there, a line the caller does not read. */
  async assertReads(principal: Principal, access: Access, at: LineOnWedding): Promise<void> {
    await this.require(principal, access, at, readReach(principal, at.projectId));
  }

  private async limits(): Promise<ChangeLimits> {
    return changeLimits.parse(await this.changes.limits());
  }

  private async require(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
    reach: BudgetReach,
  ): Promise<BudgetLineRow> {
    await this.records.require(principal, access, projectId);
    const row = await this.lines.find(projectId, lineId, reach);
    if (!row) throw errors.notFound();
    return row;
  }
}

const readReach = (principal: Principal, projectId: string): BudgetReach =>
  budgetReach(toPolicyPrincipal(principal), "read", projectId);
