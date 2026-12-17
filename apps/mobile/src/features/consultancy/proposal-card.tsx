import { useRouter } from "expo-router";

import { clientAmount, type HotelProposalClientView } from "@ampm/core";
import { Button, Card, Divider, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { proposalBadge, proposalDates } from "./consultancy.format";
import { useInDetailPanel } from "./enquiry-surface";
import { ProposalDecision } from "./proposal-decision";

export interface ProposalProps {
  readonly proposal: HotelProposalClientView;
}

/** The version and its status; the dates in pearl 80% on the gold card (58% falls under 4.5:1 there). */
export function ProposalHeading({
  proposal,
  isOpen,
}: ProposalProps & { readonly isOpen: boolean }) {
  const badge = proposalBadge[proposal.status];
  const dates = proposalDates(proposal);
  return (
    <Stack gap={1.5}>
      <Row gap={3} justify="between" align="start">
        <Text variant="heading" className="flex-1">
          {`Proposal, version ${proposal.versionNumber}`}
        </Text>
        <StatusChip label={badge.label} tone={badge.tone} size="sm" />
      </Row>
      {dates ? (
        <Text variant="data" tone={isOpen ? "body" : "muted"} className="uppercase">
          {dates}
        </Text>
      ) : null}
    </Stack>
  );
}

/** The client-visible lines and the client total; a gold hairline over the total on the gold card. */
export function ProposalLines({ proposal, isOpen }: ProposalProps & { readonly isOpen: boolean }) {
  const total = clientAmount(proposal.clientTotal.minor, proposal.clientTotal.currency);
  return (
    <Stack gap={2.5}>
      {proposal.lines.map((line) => (
        <Row key={line.id} gap={4} justify="between" align="start">
          <Text className="flex-1">{`${line.description} × ${line.quantity}`}</Text>
          <MoneyText
            amount={clientAmount(line.totalAmount.minor, line.totalAmount.currency)}
            variant="body"
          />
        </Row>
      ))}
      {proposal.lines.length > 0 ? (
        <Divider className={isOpen ? "bg-brand/30" : undefined} />
      ) : null}
      <Row gap={4} justify="between" align="center">
        <Text weight="semibold" tone="primary" className="flex-1">
          Total
        </Text>
        <MoneyText amount={total} variant="subheading" />
      </Row>
    </Stack>
  );
}

/** To the version's own screen: its document, its other versions and the comments (CP-10). */
function OpenProposal({ proposalId }: { readonly proposalId: string }) {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="sm"
      icon="chevron-right"
      onPress={() =>
        router.push({ pathname: "/portal/proposals/[id]", params: { id: proposalId } })
      }
      testID={`open-proposal-${proposalId}`}
    >
      Document and comments
    </Button>
  );
}

/**
 * One proposal version (D8): gold glass while it waits on the client's decision, base glass once
 * decided or replaced. Inside the desktop detail panel it does not blur, and a decided one is a flat
 * tint. Client amounts only; the internal total and margin never reach this view.
 */
export function ProposalCard({
  proposal,
  enquiryId,
}: ProposalProps & { readonly enquiryId: string }) {
  const isOpen = proposal.status === "shared";
  const inPanel = useInDetailPanel();
  const closedTone = inPanel ? "flat" : "glass";
  return (
    <Card
      tone={isOpen ? "gold" : closedTone}
      blur={!inPanel}
      padding="lg"
      testID={`proposal-${proposal.id}`}
    >
      <Stack gap={4}>
        <ProposalHeading proposal={proposal} isOpen={isOpen} />
        <ProposalLines proposal={proposal} isOpen={isOpen} />
        {isOpen ? <ProposalDecision proposal={proposal} enquiryId={enquiryId} /> : null}
        <OpenProposal proposalId={proposal.id} />
      </Stack>
    </Card>
  );
}
