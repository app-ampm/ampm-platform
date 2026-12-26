import { Injectable } from "@nestjs/common";
import { leftOf, type AccountBill, type FinalFigures, type MissingOfAccount } from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { BudgetStandings } from "../budget/budget-standings.service.js";
import { InvoiceCosts } from "../budget/costs/invoice-costs.service.js";
import { WeddingMoneyReads, type StandingBill } from "../wedding-payments/wedding-money.service.js";

/** What the wedding comes to now, and what a figure of it still waits for. */
export interface AccountFigures {
  readonly now: FinalFigures;
  readonly missing: MissingOfAccount;
  /** Bills AMPM still has to pay something of. */
  readonly unpaid: readonly AccountBill[];
}

const toBill = ({ id, supplier, number, amount, rest }: StandingBill): AccountBill => ({
  ...{ id, supplier, number },
  amount: toInternalMoney(amount),
  rest: toInternalMoney(rest),
});

/**
 * Adds a wedding up from what is there (AC-15.4, D-426): its invoices, its payments and what was spent on its budget. A bill
 * that is on no line of the budget is a cost of nothing, so it is said rather than counted.
 */
@Injectable()
export class AccountFiguresReads {
  constructor(
    private readonly money: WeddingMoneyReads,
    private readonly budgets: BudgetStandings,
    private readonly costs: InvoiceCosts,
  ) {}

  async of(projectId: string, tx?: Prisma.TransactionClient): Promise<AccountFigures> {
    const { bills, unasked, ...sums } = await this.money.of(projectId, tx);
    const { agreed, ...spent } = await this.budgets.settled(projectId, tx);
    const ids = bills.map(({ id }) => id);
    const lines = await this.costs.linesOf(ids, tx);
    const billed = toClientMoney(sums.billed);
    return {
      now: {
        agreed,
        billed,
        paid: toClientMoney(sums.paid),
        owed: toClientMoney(sums.owed),
        ...spent,
        ...leftOf({ billed, ...spent }),
      },
      missing: {
        milestones: [...unasked],
        bills: bills.filter(({ id }) => !lines.has(id)).map(toBill),
      },
      unpaid: bills.filter(({ rest }) => rest.gt(0)).map(toBill),
    };
  }
}
