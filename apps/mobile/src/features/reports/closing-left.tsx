import type { AccountLeft } from "@ampm/core";
import { InternalPanel, Section } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { costText, priceText } from "@/features/wedding-budget/budget.format";

import { leftText } from "./day-rows";

/**
 * What the weddings whose final account is prepared left AMPM; nothing while there are none, or for whoever is not sent it.
 *
 *   <ClosingLeft left={summary.left} />
 */
export function ClosingLeft({ left }: { readonly left: AccountLeft | null }) {
  if (!left) return null;
  return (
    <Section title="What the final accounts come to" className="max-w-3xl" testID="report-left">
      <InternalPanel look="page">
        <FactRows
          items={[
            { key: "billed", label: "Billed", value: priceText(left.billed) },
            { key: "cost", label: "Cost us", value: costText(left.cost) },
            { key: "margin", label: "We keep", value: leftText(left) },
          ]}
        />
      </InternalPanel>
    </Section>
  );
}
