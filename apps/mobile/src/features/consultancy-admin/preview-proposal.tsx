import type { HotelProposalInternalView } from "@ampm/core";
import { Text } from "@ampm/ui";

import { ProposalCard } from "../consultancy/proposal-paper";
import { clientCopy } from "./client-copy";

/**
 * The proposal as the client reads it (AProposal), for the team to check: their amounts and their
 * lines alone. A draft says that they don't have it yet, and how they answer is left out.
 */
export function PreviewProposal({ proposal }: { readonly proposal: HotelProposalInternalView }) {
  const isDraft = proposal.status === "draft";
  return (
    <ProposalCard
      proposal={clientCopy(proposal)}
      note={isDraft ? "Not sent yet" : undefined}
      testID="preview-proposal"
    >
      {isDraft ? (
        <Text tone="muted" className="text-sm">
          This is how it will read once you send it.
        </Text>
      ) : null}
    </ProposalCard>
  );
}
