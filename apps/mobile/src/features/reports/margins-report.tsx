import { useMarginReport, type ReportFilters } from "@ampm/api-client";
import type { MarginReport, MarginReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { costText, priceText } from "@/features/wedding-budget/budget.format";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";

import { MarginsSummary } from "./margins-summary";
import { ReportBody } from "./report-body";
import { isUnderTarget, marginText } from "./report-views";
import { WeddingCell } from "./wedding-cell";

type Target = MarginReport["summary"]["target"];

/** "16.1%, under", or why there is no share to show. */
function shareText(row: MarginReportRow, target: Target): string {
  if (row.marginPercent !== null) return marginText(row.marginPercent, isUnderTarget(row, target));
  return row.uncosted > 0 ? "No cost yet" : "—";
}

/** The whole table stands in the panel that says who sees it, so no figure needs a box of its own. */
const amount = (key: string, header: string, text: (row: MarginReportRow) => string) =>
  ({
    key,
    header,
    width: 135,
    align: "end",
    render: (row) => <Text className="tabular-nums">{text(row)}</Text>,
  }) satisfies DataTableColumn<MarginReportRow>;

const columnsFor = (target: Target): readonly DataTableColumn<MarginReportRow>[] => [
  {
    key: "wedding",
    header: "Wedding",
    width: 160,
    grow: true,
    render: ({ wedding }) => <WeddingCell wedding={wedding} />,
  },
  amount("approved", "They approved", ({ approved }) => priceText(approved)),
  amount("cost", "Costs us", ({ cost }) => costText(cost)),
  amount("spent", "Spent so far", ({ spent }) => costText(spent)),
  amount("margin", "We keep", ({ margin }) => costText(margin)),
  amount("percent", "Our margin", (row) => shareText(row, target)),
];

const wordsOf =
  (target: Target) =>
  (row: MarginReportRow): string =>
    [
      row.wedding.name,
      `they approved ${priceText(row.approved)}`,
      `costs us ${costText(row.cost)}`,
      `spent so far ${costText(row.spent)}`,
      `we keep ${costText(row.margin)}`,
      `our margin: ${shareText(row, target)}`,
    ].join(", ");

/**
 * What the weddings cost AMPM and leave it (TW-83, §5.16 "Internal cost and margin variance"), inside the panel that
 * says only the team sees it. The server notes who looked.
 *
 *   <MarginsReport filters={{ weddings: "finished" }} />
 */
export function MarginsReport({ filters }: { readonly filters: ReportFilters }) {
  const result = useMarginReport(filters);
  const target = result.summary?.target ?? null;
  return (
    <ReportBody
      report="margins"
      result={result}
      total={({ weddings }) => weddings}
      columns={columnsFor(target)}
      keyOf={({ wedding }) => wedding.id}
      wordsOf={wordsOf(target)}
      hrefOf={({ wedding }) => weddingBudgetHref(wedding.id)}
      opensIn="weddings"
      isInternal
    >
      {(summary) => <MarginsSummary summary={summary} />}
    </ReportBody>
  );
}
