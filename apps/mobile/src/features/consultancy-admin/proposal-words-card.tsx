import type { HotelProposalInternalView } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { FormDateInput } from "./consultancy-admin.form-widgets";
import { ProposalDocumentControls } from "./proposal-document";
import type { ProposalDraftState } from "./use-proposal-draft";

export interface ProposalWordsCardProps {
  readonly draft: ProposalDraftState;
  /** The saved draft, which a document can be attached to; null while the proposal is new. */
  readonly proposal: HotelProposalInternalView | null;
}

/** What goes with the figures (Admin-Proposal's "The words"): how long the offer holds, its document. */
export function ProposalWordsCard({ draft, proposal }: ProposalWordsCardProps) {
  return (
    <Panel title="The words">
      <FormDateInput
        label="Valid until"
        field="valid-until date"
        upcoming
        testID="proposal-valid-until"
        value={draft.totals.validUntil}
        onChange={(validUntil) => draft.setTotal({ validUntil })}
        placeholder="2027-01-31"
        helpText="Optional. The day the offer ends, today or later: year, month, day."
      />
      {proposal ? (
        <ProposalDocumentControls proposal={proposal} />
      ) : (
        <Text tone="muted">Save the draft first, then attach the proposal document here.</Text>
      )}
    </Panel>
  );
}
