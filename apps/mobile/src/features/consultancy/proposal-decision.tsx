import { useDecideHotelProposal } from "@ampm/api-client";
import type { HotelProposalClientView, HotelProposalDecision } from "@ampm/core";
import { Button, Callout, Row, Stack, useToast } from "@ampm/ui";

import { useInDetailPanel } from "./enquiry-surface";
import { isExpiredForDecision } from "./proposal.format";

interface DecisionProps {
  readonly proposal: HotelProposalClientView;
  readonly enquiryId: string;
}

/** Records the client's decision; a press while one is in flight is ignored. */
function useProposalDecision(proposalId: string, enquiryId: string) {
  const toast = useToast();
  const decide = useDecideHotelProposal(proposalId, enquiryId);
  const pending = decide.isPending ? decide.variables?.decision : undefined;
  const onDecide = (decision: HotelProposalDecision): void => {
    if (decide.isPending) return;
    decide.mutate(
      { decision },
      { onError: () => toast.show({ title: "Could not record your decision", tone: "danger" }) },
    );
  };
  return { pending, onDecide };
}

type Decision = ReturnType<typeof useProposalDecision>;

/** Asking for a revision (secondary) and declining (the gold outline): never the gold fill. */
function OtherDecisions({ pending, onDecide }: Decision) {
  return (
    <>
      <Button
        variant="secondary"
        loading={pending === "revision_requested"}
        onPress={() => onDecide("revision_requested")}
      >
        Request a revision
      </Button>
      <Button
        variant="destructive"
        loading={pending === "declined"}
        onPress={() => onDecide("declined")}
      >
        Decline
      </Button>
    </>
  );
}

/** The three decisions: the gold accept full width on a phone, all three in a row in the panel (D8). */
function DecisionButtons({ decision }: { readonly decision: Decision }) {
  const inPanel = useInDetailPanel();
  const accept = (
    <Button
      fullWidth={!inPanel}
      loading={decision.pending === "accepted"}
      onPress={() => decision.onDecide("accepted")}
    >
      Accept proposal
    </Button>
  );
  if (inPanel)
    return (
      <Row gap={2.5} wrap>
        {accept}
        <OtherDecisions {...decision} />
      </Row>
    );
  return (
    <Stack gap={2.5}>
      {accept}
      <Row gap={2.5} wrap>
        <OtherDecisions {...decision} />
      </Row>
    </Stack>
  );
}

/**
 * The client's decision on a shared proposal (CP-10): accept (the screen's gold action), ask for a
 * revision, or decline. The pressed button shows the busy state; the others ignore presses until the
 * decision is recorded. Once the version's validity has passed, accepting and declining are closed
 * (the API refuses them) and the client can only ask AMPM to refresh it, which asks for a revision.
 *
 *   {proposal.status === "shared" ? <ProposalDecision proposal={proposal} enquiryId={enquiryId} /> : null}
 */
export function ProposalDecision({ proposal, enquiryId }: DecisionProps) {
  const decision = useProposalDecision(proposal.id, enquiryId);
  if (!isExpiredForDecision(proposal, new Date())) return <DecisionButtons decision={decision} />;
  return (
    <Callout
      kind="warning"
      title="This proposal has expired"
      blur={false}
      action={{
        label: "Ask AMPM to refresh",
        onPress: () => decision.onDecide("revision_requested"),
      }}
    >
      Its prices are no longer held, so it can't be accepted. AMPM can refresh them in a new
      version.
    </Callout>
  );
}
