import type { FinalAccount } from "@ampm/core";
import { InternalPanel } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { costText } from "@/features/wedding-budget/budget.format";

import { leftWords, restOf } from "./closing.format";

/**
 * What a wedding cost AMPM and what is left, for the team's eyes alone (AFinal).
 *
 *   <AccountCosts account={account} />
 */
export function AccountCosts({
  account: { now, unpaid },
}: {
  readonly account: Pick<FinalAccount, "now" | "unpaid">;
}) {
  const others = { key: "other", label: "Other costs", value: costText(now.otherCost) };
  const rest = { key: "rest", label: "Still to pay", value: costText(restOf(unpaid)) };
  return (
    <InternalPanel
      label="Cost and margin. The family never sees this"
      className="gap-3.5 md:px-7 md:py-6"
      testID="account-costs"
    >
      <FactRows
        isNarrow
        items={[
          { key: "hotels", label: "Hotels", value: costText(now.hotelCost) },
          { key: "vendors", label: "Vendors", value: costText(now.vendorCost) },
          ...(now.otherCost.minor === 0 ? [] : [others]),
          { key: "cost", label: "Cost in all", value: costText(now.cost) },
          ...(unpaid.length === 0 ? [] : [rest]),
          { key: "left", label: "What is left", value: leftWords(now) },
        ]}
      />
    </InternalPanel>
  );
}
