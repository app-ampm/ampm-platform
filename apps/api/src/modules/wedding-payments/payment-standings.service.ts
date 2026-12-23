import { Injectable } from "@nestjs/common";
import { indiaDate } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { MilestonesRepository } from "./milestones.repository.js";
import { stillDue } from "./payment-standing.js";

/** What a wedding's family has paid, and what they owe on payments whose day has passed. */
export interface PaymentStanding {
  readonly received: Prisma.Decimal;
  readonly late: Prisma.Decimal;
}

/**
 * What the families of some weddings have paid and owe late, for the report of their budgets (TW-83, D-342). The caller
 * has shown that it reaches those weddings by the report's own right. A wedding with no payment planned is not in the
 * answer.
 */
@Injectable()
export class PaymentStandings {
  constructor(
    private readonly milestones: MilestonesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  async on(
    projectIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, PaymentStanding>> {
    const rows = await this.milestones.ofWeddings(projectIds);
    const paid = await this.ledger.sums(
      "payment_milestone",
      rows.map(({ id }) => id),
    );
    const today = indiaDate(now);
    const standings = new Map<string, PaymentStanding>();
    for (const row of rows) {
      const { received, late } = standings.get(row.projectId) ?? NOTHING;
      const isOwed = row.status === "pending" || row.status === "invoiced";
      const isLate = isOwed && row.dueDate !== null && row.dueDate < today;
      standings.set(row.projectId, {
        received: received.plus(paid.get(row.id) ?? 0),
        late: isLate ? late.plus(stillDue([row], paid)) : late,
      });
    }
    return standings;
  }
}

export const NOTHING: PaymentStanding = {
  received: new Prisma.Decimal(0),
  late: new Prisma.Decimal(0),
};
