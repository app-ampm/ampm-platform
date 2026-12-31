import { InternalPanel, Text } from "@ampm/ui";

import { AmountInput } from "./consultancy-admin.form-widgets";
import { marginOfTyped } from "./proposal-margin";
import type { ProposalDraftState } from "./use-proposal-draft";

/**
 * What AMPM keeps (Admin-Proposal): the margin of the two totals as they are typed, over the total the
 * proposal costs us. RESTRICTED-FINANCE, so all of it is inside the internal panel, and the page leaves
 * the panel out for a reader the API sends no internal total to.
 */
export function ProposalMarginPanel({ draft }: { readonly draft: ProposalDraftState }) {
  const { totals, setTotal } = draft;
  const margin = marginOfTyped(totals.clientTotal, totals.internalTotal);
  return (
    <InternalPanel className="rounded-2xl md:px-6 md:py-5" testID="proposal-form-internal">
      <Text variant="title" accessibilityRole="text" className="text-3xl">
        {margin ? `${margin.percent} margin` : "Your margin"}
      </Text>
      <Text weight="semibold" tone={margin ? "primary" : "muted"}>
        {margin ? `${margin.amount} on this proposal` : "It shows here once both totals are in."}
      </Text>
      <AmountInput
        label="What it costs us"
        field="cost to us"
        required
        testID="proposal-internal-total"
        value={totals.internalTotal}
        onChangeText={(internalTotal) => setTotal({ internalTotal })}
        helpText="The hotel’s net price, or what its commission is worked out on."
      />
    </InternalPanel>
  );
}
