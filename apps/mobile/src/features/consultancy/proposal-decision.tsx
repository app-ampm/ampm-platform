import { useRouter } from "expo-router";

import type { HotelProposalClientView } from "@ampm/core";
import { Button, Callout, Columns, ConfirmSheet, Row, Stack } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";
import { useWindowClass } from "@/navigation/use-window-class";

import { isExpiredForDecision } from "./proposal.format";
import { useProposalDecision, type ProposalDecisions } from "./use-proposal-decision";

export interface ProposalDecisionProps {
  readonly proposal: HotelProposalClientView;
}

interface AnswersProps extends ProposalDecisions {
  readonly proposalId: string;
}

/** Saying no settles the proposal and cannot be undone in the app, so it takes a second press (D-250). */
function SayNo({ proposalId, pending, decide }: AnswersProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`decline-${proposalId}`);
  const close = () => setIsAsking(false);
  return (
    <>
      <Button
        variant="secondary"
        fullWidth
        loading={pending === "declined"}
        onPress={() => setIsAsking(true)}
        className="flex-1"
        testID="proposal-decline"
      >
        Say no
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={close}
        title="Say no to this proposal?"
        description="If only some of it is wrong, ask for changes instead. You can’t change your answer here afterwards."
        confirmLabel="Say no"
        destructive
        loading={pending === "declined"}
        onConfirm={() => decide("declined", close)}
        testID="proposal-decline-sheet"
      />
    </>
  );
}

/** Changes and no, side by side: even on a phone, the longer words wider at a desk. */
function OtherAnswers(answers: AnswersProps) {
  const { isWide } = useWindowClass();
  const changes = (
    <Button
      variant="secondary"
      fullWidth
      loading={answers.pending === "revision_requested"}
      onPress={() => answers.decide("revision_requested")}
      className="flex-1"
      testID="proposal-changes"
    >
      Ask for changes
    </Button>
  );
  if (!isWide)
    return (
      <Row gap={2.5}>
        {changes}
        <SayNo {...answers} />
      </Row>
    );
  return (
    <Columns ratios={[1.4, 1]} at="md" gap={2.5}>
      <Row gap={0}>{changes}</Row>
      <Row gap={0}>
        <SayNo {...answers} />
      </Row>
    </Columns>
  );
}

/** Past its day, the API takes neither a yes nor a no: AMPM can only be asked to bring it up to date. */
function ExpiredProposal({ decide }: ProposalDecisions) {
  return (
    <Callout
      kind="warning"
      title="This proposal has expired"
      action={{ label: "Ask AMPM to refresh", onPress: () => decide("revision_requested") }}
    >
      The hotel no longer holds these prices. We can ask for new ones.
    </Callout>
  );
}

/**
 * The client's answer to a shared proposal (App-Enquiry, Portal-Enquiry): accept, the page's gold action,
 * which opens the page that asks once more; ask for changes; or say no. It takes its colours from the card
 * or the ground it stands on.
 *
 *   {proposal.status === "shared" ? <ProposalDecision proposal={proposal} /> : null}
 */
export function ProposalDecision({ proposal }: ProposalDecisionProps) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const decisions = useProposalDecision(proposal);
  if (isExpiredForDecision(proposal, new Date())) return <ExpiredProposal {...decisions} />;
  return (
    <Stack gap={isWide ? 3.5 : 2.5}>
      <Button
        size={isWide ? "lg" : "md"}
        fullWidth
        onPress={() =>
          router.push({ pathname: "/portal/proposals/[id]/accept", params: { id: proposal.id } })
        }
        testID="proposal-accept"
      >
        {isWide ? "Accept this proposal" : "Accept proposal"}
      </Button>
      <OtherAnswers {...decisions} proposalId={proposal.id} />
    </Stack>
  );
}
