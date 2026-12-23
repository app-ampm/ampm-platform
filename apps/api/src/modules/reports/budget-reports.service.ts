import { Injectable } from "@nestjs/common";
import {
  overPlan,
  sumBudget,
  type BudgetReport,
  type BudgetReportRow,
  type Money,
  type PricedLine,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { BudgetStandings } from "../budget/budget-standings.service.js";
import type { ReportWeddingRow } from "../projects/wedding-lists.repository.js";
import {
  NOTHING,
  PaymentStandings,
  type PaymentStanding,
} from "../wedding-payments/payment-standings.service.js";
import { open, rupees, weddingColumns, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { countWhere, pageOf, total, type WholeReport } from "./report-rows.js";
import { ReportWeddings, toReportedWedding } from "./report-weddings.service.js";

const COLUMNS: readonly ReportColumn<BudgetReportRow>[] = [
  ...weddingColumns<BudgetReportRow>(),
  open("Lines", ({ lines }) => String(lines)),
  open("Lines approved", ({ approvedLines }) => String(approvedLines)),
  open("Planned (INR)", ({ planned }) => rupees(planned)),
  open("Approved (INR)", ({ approved }) => rupees(approved)),
  open("Over plan (INR)", (row) => rupees(row.overPlan)),
  open("Received (INR)", ({ received }) => rupees(received)),
  open("Late (INR)", ({ late }) => rupees(late)),
];

/** What the families of the weddings pay (TW-83, §5.16 "Budget, estimate, approved, payments (client view)", D-342). */
@Injectable()
export class BudgetReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly budgets: BudgetStandings,
    private readonly payments: PaymentStandings,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<BudgetReport> {
    return pageOf(await this.whole(principal, access, query), ({ wedding }) => wedding.id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "budgets", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<BudgetReportRow, BudgetReport["summary"]>> {
    const { weddings, ids, truncated } = await this.weddings.take(principal, access, filters);
    const [budgets, payments] = await Promise.all([
      this.budgets.priced(ids),
      this.payments.on(ids, new Date()),
    ]);
    const rows = weddings.map((wedding) =>
      rowOf(wedding, budgets.get(wedding.id) ?? [], payments.get(wedding.id) ?? NOTHING),
    );
    const sum = (of: (row: BudgetReportRow) => Money): Money => ({
      minor: total(rows, (row) => of(row).minor),
      currency: "INR",
    });
    const summary = {
      weddings: rows.length,
      planned: sum(({ planned }) => planned),
      approved: sum(({ approved }) => approved),
      overPlan: sum((row) => row.overPlan),
      received: sum(({ received }) => received),
      late: sum(({ late }) => late),
    };
    return { rows, summary, truncated };
  }
}

function rowOf(
  wedding: ReportWeddingRow,
  lines: readonly PricedLine[],
  { received, late }: PaymentStanding,
): BudgetReportRow {
  return {
    wedding: toReportedWedding(wedding),
    approvedLines: countWhere(lines, ({ approved }) => approved !== null),
    // The same sums as the budget's own page shows the team.
    ...sumBudget(lines),
    overPlan: overPlan(lines),
    received: toClientMoney(received),
    late: toClientMoney(late),
  };
}
