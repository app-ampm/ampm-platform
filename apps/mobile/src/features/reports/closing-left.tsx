import { use } from "react";

import type { AccountLeft } from "@ampm/core";
import { InternalPanel } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { costText, priceText } from "@/features/wedding-budget/budget.format";
import { TeamLookContext } from "@/navigation/team-look";

import { leftText } from "./day-rows";

/**
 * What the weddings whose final account is prepared left AMPM; nothing while there are none, or for whoever is not sent it.
 *
 *   <ClosingLeft left={summary.left} />
 */
export function ClosingLeft({ left }: { readonly left: AccountLeft | null }) {
  const isNewLook = use(TeamLookContext) !== null;
  if (!left) return null;
  return (
    <Panel title="What the final accounts come to" testID="report-left">
      <InternalPanel look={isNewLook ? "page" : "box"}>
        <FactRows
          items={[
            { key: "billed", label: "Billed", value: priceText(left.billed) },
            { key: "cost", label: "Cost us", value: costText(left.cost) },
            { key: "margin", label: "We keep", value: leftText(left) },
          ]}
        />
      </InternalPanel>
    </Panel>
  );
}
