import { use } from "react";

import type { MarginReport } from "@ampm/core";
import { InternalPanel } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { NumbersNote } from "@/components/numbers-note";
import { Panel } from "@/components/panel";
import { costText, percentText, priceText } from "@/features/wedding-budget/budget.format";
import { TeamLookContext } from "@/navigation/team-look";

import { marginFinding, marginNote } from "./report-findings";

/**
 * What all the weddings of the report cost AMPM and leave it.
 *
 *   <MarginsSummary summary={summary} />
 */
export function MarginsSummary({ summary }: { readonly summary: MarginReport["summary"] }) {
  const { approved, cost, spent, overspent, margin, marginPercent } = summary;
  const isNewLook = use(TeamLookContext) !== null;
  const note = marginNote(summary);
  const share = marginPercent === null ? "" : `, ${percentText(marginPercent)}`;
  return (
    <Panel title={marginFinding(summary)} testID="report-summary">
      <InternalPanel look={isNewLook ? "page" : "box"}>
        <FactRows
          items={[
            { key: "approved", label: "They approved", value: priceText(approved) },
            { key: "cost", label: "Costs us", value: costText(cost) },
            { key: "spent", label: "Spent so far", value: costText(spent) },
            { key: "overspent", label: "Spent past plan", value: costText(overspent) },
            { key: "margin", label: "We keep", value: `${costText(margin)}${share}` },
          ]}
        />
      </InternalPanel>
      {note ? <NumbersNote>{note}</NumbersNote> : null}
    </Panel>
  );
}
