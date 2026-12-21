import type { ReactNode } from "react";

import { capitalised, formatDay, type HotelProposalInternalView } from "@ampm/core";
import { Card, Row, Stack, Text } from "@ampm/ui";

import { proposalStanding, proposalTitle } from "./consultancy-admin.format";
import { ProposalDocumentControls, StaffProposalThread } from "./proposal-document";
import { ProposalInternal } from "./proposal-internal";
import { ProposalLinesTable } from "./proposal-lines-table";

export interface ProposalPaperProps {
  readonly proposal: HotelProposalInternalView;
  /** What the client is called: "Ananya". */
  readonly callName: string;
  /** At the right of the title, or under it on a phone: edit it, see what the client sees. */
  readonly actions?: ReactNode;
}

/** The paper a proposal, or the word that there is none yet, stands on. */
export const PROPOSAL_PAPER = "gap-3 rounded-xl p-4 md:rounded-2xl md:px-6.5 md:py-5";

/** Where the version stands, and how long its offer holds. */
function Standing({ proposal }: Pick<ProposalPaperProps, "proposal">) {
  const { validUntil } = proposal;
  return (
    <Text tone="muted" className="text-sm">
      {[
        proposalStanding(proposal),
        validUntil ? `Valid until ${formatDay(validUntil, { day: "written" })}.` : null,
      ]
        .filter(Boolean)
        .join(" ")}
    </Text>
  );
}

/**
 * One version of the proposal on paper (Admin-Enquiries, Team-Enquiry): where it stands, what the client pays line by
 * line, then in the team's panel what it costs, then its document and what the client wrote about it.
 */
export function ProposalPaper({ proposal, callName, actions }: ProposalPaperProps) {
  return (
    <Card tone="paper" padding="none" className={PROPOSAL_PAPER} testID={`proposal-${proposal.id}`}>
      {/* The words keep 192, so on a phone the buttons go under them. */}
      <Row gap={3} justify="between" align="center" wrap>
        <Stack gap={1} className="min-w-48 flex-1">
          <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
            {proposalTitle(proposal)}
          </Text>
          <Standing proposal={proposal} />
        </Stack>
        {actions ? (
          <Row gap={2} align="center" wrap>
            {actions}
          </Row>
        ) : null}
      </Row>
      <ProposalLinesTable proposal={proposal} payer={capitalised(`${callName} pays`)} />
      <ProposalInternal proposal={proposal} />
      <Stack gap={3}>
        <ProposalDocumentControls proposal={proposal} />
        <StaffProposalThread proposal={proposal} />
      </Stack>
    </Card>
  );
}
