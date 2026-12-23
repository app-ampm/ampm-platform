import { Injectable } from "@nestjs/common";
import { errors, type ClientBudget, type ClientBudgetLine } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { BudgetLinesRepository } from "./budget-lines.repository.js";
import { toClientLine, toClientVendorPrice } from "./budget-lines.view.js";
import { BudgetVersionsRepository } from "./budget-versions.repository.js";
import { toClientBudget } from "./wedding-budget.view.js";

/**
 * A family's own budget (CP-24): the lines AMPM shares with them, what they approved, and what is planned where
 * `budget.family_view` lets them see it (R7, D-326).
 * The lines kept back, and what any line costs AMPM, are never read, let alone sent (AC-36.1).
 */
@Injectable()
export class ClientBudgetService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly lines: BudgetLinesRepository,
    private readonly versions: BudgetVersionsRepository,
    private readonly approvals: ClientApprovalsService,
    private readonly config: ConfigService,
  ) {}

  async read(principal: Principal, projectId: string): Promise<ClientBudget> {
    await this.weddings.requireOwn(principal, projectId);
    const policy = await this.config.get("budget.family_view");
    return toClientBudget(await this.lines.shared(projectId), policy);
  }

  /** One line, with each time they were asked about it (D-323). A line kept back is not there. */
  async line(principal: Principal, projectId: string, lineId: string): Promise<ClientBudgetLine> {
    await this.weddings.requireOwn(principal, projectId);
    const row = await this.lines.sharedOne(projectId, lineId);
    if (!row) throw errors.notFound();
    const versions = await this.versions.asked(lineId);
    const approvals = await this.approvals.ofRecords(
      principal,
      versions.map(({ approvalId }) => approvalId),
    );
    const asks = approvals.map((approval) => ({
      description:
        versions.find(({ approvalId }) => approvalId === approval.id)?.description ?? null,
      approval,
    }));
    const policy = await this.config.get("budget.family_view");
    return {
      line: toClientLine(row, policy),
      showsPlanned: policy.showsPlanned,
      vendorPrice: toClientVendorPrice(row),
      asks,
    };
  }
}
