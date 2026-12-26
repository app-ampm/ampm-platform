import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** The amounts a family may be told of, and nothing of what a line costs AMPM. */
const PRICED = {
  projectId: true,
  estimateAmount: true,
  approvedAmount: true,
} as const satisfies Prisma.BudgetLineSelect;

const COSTED = {
  ...PRICED,
  internalCostEstimate: true,
  costEntries: { where: { deletedAt: null }, select: { amount: true } },
} as const satisfies Prisma.BudgetLineSelect;

/** What was spent on a line, and by whom it is bought from. */
const SPENT = {
  approvedAmount: true,
  side: true,
  costEntries: COSTED.costEntries,
} as const satisfies Prisma.BudgetLineSelect;

export type SpentLineRow = Prisma.BudgetLineGetPayload<{ select: typeof SPENT }>;
export type PricedLineRow = Prisma.BudgetLineGetPayload<{ select: typeof PRICED }>;
export type CostedLineRow = Prisma.BudgetLineGetPayload<{ select: typeof COSTED }>;

/** The amounts on every line of some weddings' budgets, for the reports. The caller has shown that it reaches them. */
@Injectable()
export class BudgetStandingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  priced(projectIds: readonly string[]): Promise<PricedLineRow[]> {
    const where = { projectId: { in: [...projectIds] }, deletedAt: null };
    return this.prisma.budgetLine.findMany({ where, select: PRICED });
  }

  /** The same with what each costs AMPM. RESTRICTED-FINANCE. */
  costed(projectIds: readonly string[]): Promise<CostedLineRow[]> {
    const where = { projectId: { in: [...projectIds] }, deletedAt: null };
    return this.prisma.budgetLine.findMany({ where, select: COSTED });
  }

  /** What was spent on each line of one wedding. RESTRICTED-FINANCE. */
  spent(projectId: string, tx: Prisma.TransactionClient = this.prisma): Promise<SpentLineRow[]> {
    return tx.budgetLine.findMany({ where: { projectId, deletedAt: null }, select: SPENT });
  }
}
