import { Injectable } from "@nestjs/common";
import { clientAmount, costStanding, type CostStanding, type Money } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import { BudgetAgreedRepository } from "./budget-agreed.repository.js";

/** So much more, or less, on one line of a wedding's budget. */
export interface LineChange {
  readonly projectId: string;
  readonly lineId: string;
  readonly amount: Money;
}

/**
 * What a change would do to a wedding's budget before anybody agrees to it (AC-29.2, D-327), for the modules
 * that stand on this one. It says how far the change goes and never writes: only the family's yes moves a line.
 */
@Injectable()
export class BudgetImpact {
  constructor(
    private readonly agreed: BudgetAgreedRepository,
    private readonly changes: LargeChanges,
  ) {}

  /** A line of this wedding's budget by its title, and whom it is bought from; null when it has none such. */
  line(
    projectId: string,
    lineId: string,
    tx: Prisma.TransactionClient,
  ): ReturnType<BudgetAgreedRepository["line"]> {
    return this.agreed.line(projectId, lineId, tx);
  }

  async of(
    { projectId, lineId, amount }: LineChange,
    tx?: Prisma.TransactionClient,
  ): Promise<CostStanding> {
    const [lines, limits] = await Promise.all([
      this.agreed.lines(projectId, tx),
      this.changes.limits(),
    ]);
    const line = lines.find(({ id }) => id === lineId);
    const total = lines.reduce((sum, line) => sum + toClientMoney(line.amount).minor, 0);
    const agreed = line?.isAgreed ? toClientMoney(line.amount) : null;
    const base = { line: agreed, total: clientAmount(total) };
    return costStanding({ amount, ...base }, limits);
  }
}
