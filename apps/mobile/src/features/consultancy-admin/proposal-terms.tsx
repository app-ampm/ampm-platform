import type { HotelProposalInternalView } from "@ampm/core";
import { Grid, Stack, Text } from "@ampm/ui";

import { FormDateInput } from "./consultancy-admin.form-widgets";
import { ProposalDocumentControls } from "./proposal-document";
import type { ProposalDraftState } from "./use-proposal-draft";

export interface ProposalTermsProps {
  readonly draft: ProposalDraftState;
  /** The saved draft, which a document can be attached to; null while the proposal is new. */
  readonly proposal: HotelProposalInternalView | null;
}

/** What goes with the figures (AProposalEdit): how long the price is held, and the proposal as a document. */
export function ProposalTerms({ draft, proposal }: ProposalTermsProps) {
  return (
    <Grid columns={{ md: 2, lg: 2 }} gap={6}>
      <FormDateInput
        label="Price held until"
        field="valid-until date"
        upcoming
        testID="proposal-valid-until"
        value={draft.totals.validUntil}
        onChange={(validUntil) => draft.setTotal({ validUntil })}
        helpText="Optional. The day the offer ends, today or later."
      />
      <Stack gap={2}>
        <Text variant="label">The proposal document</Text>
        {proposal ? (
          <ProposalDocumentControls proposal={proposal} />
        ) : (
          <Text tone="muted">Save the draft first, then attach the proposal document here.</Text>
        )}
      </Stack>
    </Grid>
  );
}
