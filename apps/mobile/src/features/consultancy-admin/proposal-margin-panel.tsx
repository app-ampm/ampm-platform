import { InternalPanel, Text, uiCopy } from "@ampm/ui";

import { AmountInput } from "./consultancy-admin.form-widgets";
import { marginOfTyped } from "./proposal-margin";
import { FigureRow } from "./section-parts";
import type { ProposalDraftState } from "./use-proposal-draft";

/**
 * What AMPM keeps (AProposalEdit's "Cost and margin"): what the proposal costs us, and the margin of the two totals as
 * they are typed. RESTRICTED-FINANCE, so all of it is inside the internal panel, and the page leaves the panel out for a
 * reader the API sends no internal total to.
 */
export function ProposalMarginPanel({ draft }: { readonly draft: ProposalDraftState }) {
  const { totals, setTotal } = draft;
  const margin = marginOfTyped(totals.clientTotal, totals.internalTotal);
  return (
    <InternalPanel
      label={`Cost and margin. ${uiCopy.internalPanel.label}`}
      className="gap-4 rounded-md md:px-7 md:py-6"
      testID="proposal-form-internal"
    >
      <AmountInput
        label="What it costs us"
        field="cost to us"
        required
        testID="proposal-internal-total"
        value={totals.internalTotal}
        onChangeText={(internalTotal) => setTotal({ internalTotal })}
        helpText="The hotel’s net price, or what its commission is worked out on."
      />
      {margin ? (
        <FigureRow label={`Our margin, ${margin.percent}`} value={margin.amount} />
      ) : (
        <Text tone="muted">Our margin shows here once both totals are in.</Text>
      )}
    </InternalPanel>
  );
}
