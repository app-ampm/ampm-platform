import { Injectable } from "@nestjs/common";
import {
  overspend,
  sumBudget,
  sumBudgetCosts,
  type MarginReport,
  type MarginReportRow,
  type ReportFile,
  type SpentLine,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { BudgetStandings } from "../budget/budget-standings.service.js";
import { finance, open, rupees, weddingColumns, type ReportColumn } from "./report-cells.js";
import { ReportExports, WHOLE_REPORT } from "./report-exports.service.js";
import { countWhere, pageOf, total, type WholeReport } from "./report-rows.js";
import { ReportWeddings, toReportedWedding } from "./report-weddings.service.js";

const COLUMNS: readonly ReportColumn<MarginReportRow>[] = [
  ...weddingColumns<MarginReportRow>(),
  open("Approved (INR)", ({ approved }) => rupees(approved)),
  finance("Expected cost (INR)", ({ cost }) => rupees(cost)),
  finance("Spent (INR)", ({ spent }) => rupees(spent)),
  finance("Overspent (INR)", ({ overspent }) => rupees(overspent)),
  finance("Margin (INR)", ({ margin }) => rupees(margin)),
  finance("Margin (%)", ({ marginPercent }) => marginPercent?.toFixed(1) ?? ""),
  finance("Lines with no cost", ({ uncosted }) => String(uncosted)),
];

/** What some lines cost AMPM and leave it, as the budget's own page adds them up. */
const costsOf = (lines: readonly SpentLine[]) => ({
  approved: sumBudget(lines).approved,
  ...sumBudgetCosts(lines),
  overspent: {
    minor: total(lines, (line) => overspend(line)?.minor ?? 0),
    currency: "INR" as const,
  },
});

/**
 * What the weddings cost AMPM and leave it (TW-83, §5.16 "Internal cost and margin variance", D-342). RESTRICTED-FINANCE:
 * every look at it is written down (§9), and its file is Finance's and the Super Admin's alone.
 */
@Injectable()
export class MarginReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly budgets: BudgetStandings,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<MarginReport> {
    const report = await this.whole(principal, access, query);
    const { cursor, limit, ...filters } = query;
    const page = pageOf(report, ({ wedding }) => wedding.id, { cursor, limit });
    await this.audit.record({
      action: "restricted_read",
      entityType: "report",
      entityId: WHOLE_REPORT,
      projectId: filters.projectId,
      after: { report: "margins", filters, count: page.items.length },
    });
    return page;
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    const holds = "RESTRICTED-FINANCE" as const;
    const taken = { report: "margins" as const, filters, columns: COLUMNS, holds };
    return this.exports.take(principal, taken, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<MarginReportRow, MarginReport["summary"]>> {
    const { weddings, ids, truncated } = await this.weddings.take(principal, access, filters);
    const [budgets, { percent }] = await Promise.all([
      this.budgets.costed(ids),
      this.config.get("finance.margin_target"),
    ]);
    const rows = weddings.map((wedding) => ({
      wedding: toReportedWedding(wedding),
      ...costsOf(budgets.get(wedding.id) ?? []),
    }));
    const under = countWhere(rows, ({ marginPercent: kept }) => kept !== null && kept < percent);
    const summary = {
      weddings: rows.length,
      ...costsOf([...budgets.values()].flat()),
      target: percent === 0 ? null : { percent, under },
    };
    return { rows, summary, truncated };
  }
}
