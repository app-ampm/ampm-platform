import { Injectable } from "@nestjs/common";
import type { BudgetSide } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const LINE_SELECT = {
  id: true,
  title: true,
  estimateAmount: true,
  approvedAmount: true,
  reviewedAmount: true,
} as const satisfies Prisma.BudgetLineSelect;

/** One line of a budget as the whole of it is added up: what the family agreed to, or what is planned until then. */
export interface CountedLine {
  readonly id: string;
  readonly title: string;
  readonly isAgreed: boolean;
  readonly amount: Prisma.Decimal;
  /** The amount the team last planned around. */
  readonly reviewed: Prisma.Decimal;
}

/** A wedding's budget as its large changes are measured (D-327): `budget_lines`, by what the family agreed to. */
@Injectable()
export class BudgetAgreedRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Has the changes of one wedding's agreed amounts follow one another until the transaction ends. The family's
   * answer does not hold the wedding, so two of their answers could otherwise each miss the other. Taken before
   * a line is written, never after.
   */
  async hold(projectId: string, tx: Prisma.TransactionClient): Promise<void> {
    const key = `ampm.budget.agreed.${projectId}`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
  }

  /** One line of the wedding's budget by its title, agreed to or not. */
  line(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string; title: string; side: BudgetSide | null } | null> {
    return tx.budgetLine.findFirst({
      where: { id, projectId, deletedAt: null },
      select: { id: true, title: true, side: true },
    });
  }

  /** Every line of the wedding's budget with an amount. */
  async lines(
    projectId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<CountedLine[]> {
    const rows = await tx.budgetLine.findMany({
      where: { projectId, deletedAt: null },
      select: LINE_SELECT,
    });
    return rows.flatMap(({ id, title, estimateAmount, approvedAmount, reviewedAmount }) => {
      const amount = approvedAmount ?? estimateAmount;
      if (amount === null) return [];
      const isAgreed = approvedAmount !== null;
      const reviewed = isAgreed ? (reviewedAmount ?? amount) : amount;
      return [{ id, title, isAgreed, amount, reviewed }];
    });
  }

  /** The team plans around this amount for a line from now on. */
  async planAround(id: string, amount: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.budgetLine.update({ where: { id }, data: { reviewedAmount: amount } });
  }

  /** The team plans around every amount as the family agreed to it. */
  async planAroundAll(projectId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`
      UPDATE budget_lines SET reviewed_amount = approved_amount
      WHERE project_id = ${projectId}::uuid AND approved_amount IS NOT NULL
        AND reviewed_amount IS DISTINCT FROM approved_amount`;
  }
}
