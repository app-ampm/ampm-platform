import { Injectable } from "@nestjs/common";
import { errors, type BudgetSharingRequest } from "@ampm/core";
import { budgetReach } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { BudgetLinesRepository, type BudgetLineRow } from "./budget-lines.repository.js";
import { BudgetWrites } from "./budget-writes.service.js";

/** What the family is asked about, or said yes to, is theirs to see. */
function assertMayHide({ status, approvedAmount, title }: BudgetLineRow): void {
  if (status !== "proposed" && approvedAmount === null) return;
  const why = approvedAmount === null ? "is deciding on" : "approved";
  throw errors.conflict(`The family ${why} “${title}”, so they keep seeing it`);
}

/**
 * Which lines of the budget the family sees (permission-matrix §5.7, "S"). A new line is the team's own until
 * somebody shares it, and each one shown or taken back is audited (§9).
 */
@Injectable()
export class BudgetSharing {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
  ) {}

  async change(
    principal: Principal,
    access: Access,
    projectId: string,
    { lineIds, clientVisible }: BudgetSharingRequest,
  ): Promise<void> {
    const reach = budgetReach(toPolicyPrincipal(principal), "share", projectId);
    await this.writes.on(principal, access, projectId, async (held) => {
      const rows = await this.writes.these(held, lineIds, reach);
      const changing = rows.filter((row) => row.clientVisible !== clientVisible);
      for (const row of changing) {
        if (!clientVisible) assertMayHide(row);
        await this.lines.update(row.id, { clientVisible }, staffId(principal), held.tx);
        await this.writes.record(held, {
          action: clientVisible ? "share" : "update",
          entityId: row.id,
          before: { clientVisible: row.clientVisible },
          after: { clientVisible },
        });
      }
    });
  }
}
