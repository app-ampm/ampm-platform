import { Injectable } from "@nestjs/common";
import type { ClientBudget } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { BudgetLinesRepository } from "./budget-lines.repository.js";
import { toClientBudget } from "./wedding-budget.view.js";

/**
 * A family's own budget (CP-24): the lines AMPM shares with them, what is planned and what they approved.
 * The lines kept back, and what any line costs AMPM, are never read, let alone sent (AC-36.1).
 */
@Injectable()
export class ClientBudgetService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly lines: BudgetLinesRepository,
  ) {}

  async read(principal: Principal, projectId: string): Promise<ClientBudget> {
    await this.weddings.requireOwn(principal, projectId);
    return toClientBudget(await this.lines.shared(projectId));
  }
}
