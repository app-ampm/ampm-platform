import type { HotelProposalInternalView } from "@ampm/core";
import { StatusChip, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { proposalChip } from "../consultancy/proposal-page.format";
import { ProposalRows, ProposalSplit } from "../consultancy/proposal-price";
import { clientCopy } from "./client-copy";

/**
 * The proposal as the client reads it (Portal-Enquiry), for the team to check: their amounts and their
 * lines alone. A draft says that they don't have it yet, and how they answer is left out.
 */
export function PreviewProposal({ proposal }: { readonly proposal: HotelProposalInternalView }) {
  const isWide = useLayoutAt("md");
  const copy = clientCopy(proposal);
  const isDraft = proposal.status === "draft";
  const chip = proposalChip(copy, new Date(), isWide);
  return (
    <Panel
      title={`Proposal, version ${proposal.versionNumber}`}
      trailing={
        <StatusChip
          label={isDraft ? "Not sent yet" : chip.label}
          tone={isDraft ? "neutral" : chip.tone}
          size="sm"
        />
      }
      testID="preview-proposal"
    >
      {isWide ? <ProposalRows proposal={copy} /> : <ProposalSplit proposal={copy} />}
      {isDraft ? (
        <Text tone="muted" className="text-sm">
          This is how it will read once you send it.
        </Text>
      ) : null}
    </Panel>
  );
}
