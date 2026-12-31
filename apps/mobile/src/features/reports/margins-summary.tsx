import type { MarginReport, MarginReportRow } from "@ampm/core";
import { Columns, InternalPanel, Section, Text } from "@ampm/ui";

import { Bars } from "@/components/bars";
import { FactRows } from "@/components/fact-rows";
import { costText, percentText, priceText } from "@/features/wedding-budget/budget.format";

import { marginFinding, marginNote } from "./report-findings";
import { marginBars } from "./report-views";

export interface MarginsSummaryProps {
  readonly summary: MarginReport["summary"];
  /** The weddings whose share is drawn, those that leave the least; none while not all of them are read. */
  readonly rows: readonly MarginReportRow[];
}

/** What all of them come to, each of AMPM's own figures under the lock over them. */
function Sums({ summary }: Pick<MarginsSummaryProps, "summary">) {
  const { approved, cost, spent, overspent, margin, marginPercent } = summary;
  const share = marginPercent === null ? "" : `, ${percentText(marginPercent)}`;
  return (
    <FactRows
      items={[
        { key: "approved", label: "They approved", value: priceText(approved) },
        { key: "cost", label: "Costs us", value: costText(cost) },
        { key: "spent", label: "Spent so far", value: costText(spent) },
        { key: "overspent", label: "Spent past plan", value: costText(overspent) },
        { key: "margin", label: "We keep", value: `${costText(margin)}${share}` },
      ]}
    />
  );
}

/**
 * What all the weddings of the report cost AMPM and leave it, beside the ones that leave the least.
 *
 *   <MarginsSummary summary={summary} rows={items} />
 */
export function MarginsSummary({ summary, rows }: MarginsSummaryProps) {
  const bars = marginBars(rows, summary.target);
  const note = marginNote(summary);
  return (
    <Section title={marginFinding(summary)} testID="report-summary">
      <InternalPanel look="page">
        {bars.length > 0 ? (
          <Columns ratios={[1.4, 1]} gap={12} stackedGap={6} align="start">
            <Bars bars={bars} hasLongValues />
            <Sums summary={summary} />
          </Columns>
        ) : (
          <Sums summary={summary} />
        )}
      </InternalPanel>
      {note ? <Text className="text-md">{note}</Text> : null}
    </Section>
  );
}
