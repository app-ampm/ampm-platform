import type { ReactNode } from "react";

import { capitalised, formatDay, type HotelProposalInternalView } from "@ampm/core";
import { Section, Stack } from "@ampm/ui";

import { proposalStanding, proposalTitle } from "./consultancy-admin.format";
import { ProposalDocumentControls, StaffProposalThread } from "./proposal-document";
import { ProposalInternal } from "./proposal-internal";
import { ProposalLinesTable } from "./proposal-lines-table";

export interface ProposalPaperProps {
  readonly proposal: HotelProposalInternalView;
  /** What the client is called: "Ananya". */
  readonly callName: string;
  /** At the right of the title: change it. */
  readonly actions?: ReactNode;
}

/** Where the version stands, and how long its offer holds. */
function standingLine(proposal: HotelProposalInternalView): string {
  const { validUntil } = proposal;
  const until = validUntil ? `Valid until ${formatDay(validUntil, { day: "written" })}.` : null;
  return [proposalStanding(proposal), until].filter(Boolean).join(" ");
}

/**
 * One version of the proposal on a request: where it stands, what the client pays line by line, then in the team's panel
 * what it costs, then its document and what the client wrote about it.
 */
export function ProposalPaper({ proposal, callName, actions }: ProposalPaperProps) {
  return (
    <Section
      title={proposalTitle(proposal)}
      lead={standingLine(proposal)}
      trailing={actions}
      testID={`proposal-${proposal.id}`}
    >
      <Stack gap={5}>
        <ProposalLinesTable proposal={proposal} payer={capitalised(`${callName} pays`)} />
        <ProposalInternal proposal={proposal} />
        <ProposalDocumentControls proposal={proposal} />
        <StaffProposalThread proposal={proposal} />
      </Stack>
    </Section>
  );
}
