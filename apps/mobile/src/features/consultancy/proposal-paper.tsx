import { View } from "react-native";

import { useBookingMilestones, useProposalDocumentLink } from "@ampm/api-client";
import type { HotelProposalClientView } from "@ampm/core";
import { Button, Card, Row, StatusChip, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { OpenLinkButton } from "../hotels-admin/open-link-button";
import { ProposalDecision } from "./proposal-decision";
import { answerLine, depositDue, ifYouSayYes, proposalChip } from "./proposal-page.format";
import { ProposalRows, ProposalSplit } from "./proposal-price";
import { isExpiredForDecision } from "./proposal.format";
import { useProposalAnswering } from "./use-proposal-answering";

interface PaperProps {
  readonly proposal: HotelProposalClientView;
}

function PaperHeading({ proposal }: PaperProps) {
  const { isWide } = useWindowClass();
  const chip = proposalChip(proposal, new Date(), isWide);
  // A day to decide by is a day, not a warning.
  const isDay = proposal.status === "shared";
  return (
    <Row gap={2.5} justify="between" align="center">
      <Text
        weight="bold"
        tone="muted"
        accessibilityRole="header"
        className="flex-1 text-sm md:text-lg"
      >
        {`Proposal, version ${proposal.versionNumber}`}
      </Text>
      <StatusChip
        label={chip.label}
        tone={chip.tone}
        icon={isDay ? (isWide ? "clock" : null) : undefined}
      />
    </Row>
  );
}

/** At a desk, what a yes would set going, before it is said. */
function IfYouSayYes({ proposal }: PaperProps) {
  const milestones = useBookingMilestones(proposal.enquiryId);
  const deposit = depositDue(milestones.data?.items ?? []);
  const { stillNeeded } = useProposalAnswering(proposal);
  return (
    <View className="gap-1.5 rounded-lg bg-surface-inset px-5 py-3.5">
      <Text weight="extrabold">If you say yes</Text>
      <Text>{ifYouSayYes(deposit, new Date(), stillNeeded)}</Text>
    </View>
  );
}

/** The document AMPM prepared, opened through a fresh link each time. */
function ProposalDocument({ proposal }: PaperProps) {
  const link = useProposalDocumentLink("client");
  if (!proposal.documentId) return null;
  return (
    <Row gap={4} justify="between" align="center" testID="proposal-document">
      <Text tone="muted" className="flex-1 text-md">
        The whole proposal, as a document
      </Text>
      <OpenLinkButton link={link} id={proposal.id} inBrowser name="the proposal document" />
    </Row>
  );
}

/** What the client answered, once they have; and for changes, the way to the comments that say which. */
function Answered({ proposal, isOnItsPage }: ProposalPaperProps) {
  const link = usePageLink();
  const line = answerLine(proposal, new Date(), useProposalAnswering(proposal));
  if (!line) return null;
  return (
    <View className="gap-3 rounded-lg bg-surface-inset px-5 py-3.5" testID="proposal-answered">
      <Text weight="semibold">{line}</Text>
      {proposal.status === "revision_requested" && !isOnItsPage ? (
        <Button
          variant="ink"
          size="sm"
          {...link({ pathname: "/portal/proposals/[id]", params: { id: proposal.id } })}
          testID="proposal-say-changes"
        >
          Open the comments
        </Button>
      ) : null}
    </View>
  );
}

export interface ProposalPaperProps extends PaperProps {
  /** On the version's own page, which has the comments; elsewhere the card links to them. */
  readonly isOnItsPage?: boolean | undefined;
  /** The enquiry can be read, not changed (its wedding is on hold): the answer is not asked for. */
  readonly isReadOnly?: boolean | undefined;
}

/** The way to the version's own page, for its comments (CP-10). */
function CommentsLink({ proposal }: PaperProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link({ pathname: "/portal/proposals/[id]", params: { id: proposal.id } })}
      testID={`open-proposal-${proposal.id}`}
    >
      Comments on this version
    </Button>
  );
}

/**
 * One version of the hotel's proposal on paper (App-Enquiry, Portal-Enquiry): what it costs and what of,
 * its document, and at a desk the answer too. On a phone the answer stands under the card, on the page.
 * Client amounts only.
 *
 *   <ProposalPaper proposal={proposal} />
 */
export function ProposalPaper({
  proposal,
  isOnItsPage = false,
  isReadOnly = false,
}: ProposalPaperProps) {
  const { isWide } = useWindowClass();
  const isOpen = proposal.status === "shared" && !isReadOnly;
  const { turn } = useProposalAnswering(proposal);
  const canAccept = isOpen && !turn && !isExpiredForDecision(proposal, new Date());
  return (
    <>
      <Card
        tone="paper"
        className="gap-2.5 rounded-xl p-4.5 md:gap-3.5 md:rounded-3xl md:p-7"
        testID={`proposal-${proposal.id}`}
      >
        <PaperHeading proposal={proposal} />
        {isWide ? <ProposalRows proposal={proposal} /> : <ProposalSplit proposal={proposal} />}
        <ProposalDocument proposal={proposal} />
        <Answered proposal={proposal} isOnItsPage={isOnItsPage} />
        {isWide && canAccept ? <IfYouSayYes proposal={proposal} /> : null}
        {isWide && isOpen ? <ProposalDecision proposal={proposal} /> : null}
        {isWide && canAccept ? (
          <Text tone="muted" className="text-md">
            We’ll ask you once more before anything is booked.
          </Text>
        ) : null}
        {isOnItsPage ? null : <CommentsLink proposal={proposal} />}
      </Card>
      {!isWide && isOpen ? <ProposalDecision proposal={proposal} /> : null}
    </>
  );
}
