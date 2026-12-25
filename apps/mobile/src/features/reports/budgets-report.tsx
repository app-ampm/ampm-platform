import { use } from "react";

import { useBudgetReport, type ReportFilters } from "@ampm/api-client";
import type { BudgetReportRow, Money } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";
import { TeamLookContext } from "@/navigation/team-look";

import { ReportBody } from "./report-body";
import { ReportSummary } from "./report-summary";
import { BUDGETS_VIEW } from "./report-views";
import { WeddingCell } from "./wedding-cell";

const amount = (key: string, header: string, of: (row: BudgetReportRow) => Money) =>
  ({
    key,
    header,
    width: 135,
    align: "end",
    render: (row) => <Text className="tabular-nums">{priceText(of(row))}</Text>,
  }) satisfies DataTableColumn<BudgetReportRow>;

/** The page of the team's new look has room for a heading the card cut short. */
const columnsFor = (isOnPage: boolean): readonly DataTableColumn<BudgetReportRow>[] => [
  {
    key: "wedding",
    header: "Wedding",
    width: 170,
    grow: true,
    render: ({ wedding }) => <WeddingCell wedding={wedding} />,
  },
  {
    key: "lines",
    header: "Lines approved",
    width: isOnPage ? 140 : 120,
    render: ({ approvedLines, lines }) => (
      <Text className="tabular-nums">{`${approvedLines} of ${lines}`}</Text>
    ),
  },
  amount("planned", "Planned", ({ planned }) => planned),
  amount("approved", "Approved", ({ approved }) => approved),
  amount("paid", "Paid", ({ received }) => received),
  amount("late", "Late", ({ late }) => late),
];

const wordsOf = (row: BudgetReportRow): string =>
  [
    row.wedding.name,
    `${row.approvedLines} of ${row.lines} lines approved`,
    `planned ${priceText(row.planned)}`,
    `approved ${priceText(row.approved)}`,
    `paid ${priceText(row.received)}`,
    row.late.minor > 0 ? `${priceText(row.late)} is late` : null,
  ]
    .filter(Boolean)
    .join(", ");

/**
 * What the families agreed to and paid (TW-83, §5.16 "Budget: estimate against approved, payments"): their amounts
 * alone, never a cost.
 *
 *   <BudgetsReport filters={{ weddings: "all" }} />
 */
export function BudgetsReport({ filters }: { readonly filters: ReportFilters }) {
  const isOnPage = use(TeamLookContext) !== null;
  return (
    <ReportBody
      report="budgets"
      result={useBudgetReport(filters)}
      total={BUDGETS_VIEW.total}
      columns={columnsFor(isOnPage)}
      keyOf={({ wedding }) => wedding.id}
      wordsOf={wordsOf}
      hrefOf={({ wedding }) => weddingBudgetHref(wedding.id)}
      opensIn="weddings"
    >
      {(summary) => <ReportSummary view={BUDGETS_VIEW} summary={summary} testID="report-summary" />}
    </ReportBody>
  );
}
