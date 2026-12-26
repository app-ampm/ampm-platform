import { Injectable } from "@nestjs/common";
import {
  sumBudget,
  type KeptFigures,
  type Money,
  type PricedLine,
  type SpentLine,
} from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { sumOfCosts } from "./budget-lines.view.js";
import {
  BudgetStandingsRepository,
  type PricedLineRow,
  type SpentLineRow,
} from "./budget-standings.repository.js";

/** What a wedding's budget came to in the end. */
export type SettledBudget = Pick<KeptFigures, "hotelCost" | "vendorCost" | "otherCost"> & {
  readonly agreed: Money;
};

const priced = (amount: Prisma.Decimal | null) => (amount === null ? null : toClientMoney(amount));

const pricesOf = ({ estimateAmount, approvedAmount }: PricedLineRow): PricedLine => ({
  estimate: priced(estimateAmount),
  approved: priced(approvedAmount),
});

/** The lines of each wedding; one with no budget yet is not in the answer. */
function byWedding<Row extends PricedLineRow, Line>(
  rows: readonly Row[],
  toLine: (row: Row) => Line,
): ReadonlyMap<string, Line[]> {
  const lines = new Map<string, Line[]>();
  for (const row of rows) {
    const theirs = lines.get(row.projectId);
    if (theirs) theirs.push(toLine(row));
    else lines.set(row.projectId, [toLine(row)]);
  }
  return lines;
}

/**
 * The amounts on the budgets of some weddings, for the reports to add up as the budget page does (TW-83, D-342). The
 * caller has shown that it reaches those weddings by the report's own right. What families pay and what AMPM does are
 * two reads, so the report of the first never holds a cost (A-4).
 */
@Injectable()
export class BudgetStandings {
  constructor(private readonly lines: BudgetStandingsRepository) {}

  async priced(projectIds: readonly string[]): Promise<ReadonlyMap<string, PricedLine[]>> {
    return byWedding(await this.lines.priced(projectIds), pricesOf);
  }

  /** With what each line costs AMPM, and what was spent on it. RESTRICTED-FINANCE. */
  async costed(projectIds: readonly string[]): Promise<ReadonlyMap<string, SpentLine[]>> {
    return byWedding(await this.lines.costed(projectIds), (row) => ({
      ...pricesOf(row),
      cost: row.internalCostEstimate === null ? null : toInternalMoney(row.internalCostEstimate),
      spent: sumOfCosts(row.costEntries),
    }));
  }

  /**
   * What the family of one wedding approved, and what was spent on its lines by whom each is bought from, for its final
   * account (D-426). RESTRICTED-FINANCE.
   */
  async settled(projectId: string, tx?: Prisma.TransactionClient): Promise<SettledBudget> {
    const lines = await this.lines.spent(projectId, tx);
    const from = (side: SpentLineRow["side"]) =>
      sumOfCosts(lines.filter((line) => line.side === side).flatMap((line) => line.costEntries));
    const approved = lines.map((line) => ({
      estimate: null,
      approved: priced(line.approvedAmount),
    }));
    return {
      agreed: sumBudget(approved).approved,
      hotelCost: from("hotel"),
      vendorCost: from("vendor"),
      otherCost: from(null),
    };
  }
}
