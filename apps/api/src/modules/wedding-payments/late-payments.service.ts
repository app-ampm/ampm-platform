import { Injectable } from "@nestjs/common";
import type { LatePayments } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { milestoneScope } from "./owed-scope.js";
import { OwedRepository, type LateMilestoneRow } from "./owed.repository.js";
import { stillDue } from "./payment-standing.js";

/**
 * What the families of some weddings have not paid in time (AC-29.4, D-340), for who reads their milestones: how
 * many, how much is still to come in on them, and the one that has waited longest. A wedding with none is not in
 * the answer. What AMPM owes its suppliers is never in it (A-4).
 */
@Injectable()
export class LatePaymentReads {
  constructor(
    private readonly owed: OwedRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  async on(
    principal: Principal,
    projectIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, LatePayments>> {
    const rows = await this.owed.lateMilestones(milestoneScope(principal), projectIds, now);
    const paid = await this.ledger.sums(
      "payment_milestone",
      rows.map(({ id }) => id),
    );
    const late = new Map<string, LateMilestoneRow[]>();
    for (const row of rows) late.set(row.projectId, [...(late.get(row.projectId) ?? []), row]);
    return new Map(
      [...late].flatMap(([projectId, theirs]) => {
        const [oldest] = theirs;
        if (!oldest) return [];
        const view: LatePayments = {
          count: theirs.length,
          owed: toClientMoney(stillDue(theirs, paid)),
          oldest: {
            id: oldest.id,
            name: oldest.name,
            dueDate: isoDay(oldest.dueDate),
            saysPaid: oldest.saidPaidAt !== null,
          },
        };
        return [[projectId, view] as const];
      }),
    );
  }
}
