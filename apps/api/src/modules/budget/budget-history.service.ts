import { Injectable } from "@nestjs/common";
import type { BudgetLineHistory } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { ApprovalsService } from "../approvals/approvals.service.js";
import { BudgetCorrectionsRepository } from "./budget-corrections.repository.js";
import { BudgetReads, type LineOnWedding } from "./budget-reads.service.js";
import { BudgetVendorLinesRepository } from "./budget-vendor-lines.repository.js";
import { BudgetVersionsRepository } from "./budget-versions.repository.js";

/**
 * What has happened with one line between AMPM and the family (TW-37, D-323): each time they were asked and
 * what they said, of its amount or of a vendor's price for it, and what Finance corrected afterwards. Whoever reads
 * the line reads it.
 */
@Injectable()
export class BudgetHistory {
  constructor(
    private readonly reads: BudgetReads,
    private readonly versions: BudgetVersionsRepository,
    private readonly priced: BudgetVendorLinesRepository,
    private readonly corrections: BudgetCorrectionsRepository,
    private readonly approvals: ApprovalsService,
  ) {}

  async of(principal: Principal, access: Access, at: LineOnWedding): Promise<BudgetLineHistory> {
    await this.reads.assertReads(principal, access, at);
    const [asked, vendorAsks, corrections] = await Promise.all([
      this.versions.asked(at.lineId),
      this.priced.asks(at.lineId),
      this.corrections.of(at.lineId),
    ]);
    const asks = await this.approvals.ofRecords([
      ...asked.map(({ approvalId }) => approvalId),
      ...vendorAsks,
    ]);
    return {
      asks: asks.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)),
      corrections: corrections.map(({ from, to, at: day, ...correction }) => ({
        ...correction,
        from: toClientMoney(from),
        to: toClientMoney(to),
        at: day.toISOString(),
      })),
    };
  }
}
