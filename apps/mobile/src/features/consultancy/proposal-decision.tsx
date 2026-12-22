import type { HotelProposalClientView } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { alsoSeenBy } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { isExpiredForDecision } from "./proposal.format";
import { useProposalAnswering } from "./use-proposal-answering";
import { useProposalDecision } from "./use-proposal-decision";

export interface ProposalDecisionProps {
  readonly proposal: HotelProposalClientView;
}

/** Past its day, the API takes neither a yes nor a no: AMPM can only be asked to bring it up to date. */
function ExpiredProposal({ onRefresh }: { readonly onRefresh: (() => void) | undefined }) {
  return (
    <Callout
      kind="warning"
      title="This proposal has expired"
      action={onRefresh ? { label: "Ask AMPM to refresh", onPress: onRefresh } : undefined}
    >
      The hotel no longer holds these prices. We can ask for new ones.
    </Callout>
  );
}

/**
 * The client's answer to a shared proposal (App-Enquiry, Portal-Enquiry): accept, which opens the page that
 * asks once more; ask for changes, saying which; or say no. On a wedding it is the family's to answer, so
 * someone who doesn't decide for it reads who does (D-317).
 *
 *   {proposal.status === "shared" ? <ProposalDecision proposal={proposal} /> : null}
 */
export function ProposalDecision({ proposal }: ProposalDecisionProps) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const { pending, decide } = useProposalDecision(proposal);
  const { approval, readerId, turn } = useProposalAnswering(proposal);
  if (isExpiredForDecision(proposal, new Date())) {
    const refresh = () => decide({ decision: "revision_requested" });
    return <ExpiredProposal onRefresh={turn ? undefined : refresh} />;
  }
  const seenBy = approval ? alsoSeenBy(approval, readerId) : "";
  return (
    <ApprovePanel
      recordId={proposal.id}
      approval={approval}
      readerId={readerId}
      yes={{
        label: isWide ? "Accept this proposal" : "Accept proposal",
        ...link({ pathname: "/portal/proposals/[id]/accept", params: { id: proposal.id } }),
      }}
      changes={{
        description: `We take it up with the hotel and send you a new version. ${seenBy}`.trim(),
        placeholder: "e.g. Ten rooms fewer, and dinner on the terrace",
        isSending: pending === "revision_requested",
        onSend: (note, onDone) => decide({ decision: "revision_requested", note }, onDone),
      }}
      no={{
        title: "Say no to this proposal?",
        isSending: pending === "declined",
        onSend: (onDone) => decide({ decision: "declined" }, onDone),
      }}
      testID="proposal"
    />
  );
}
