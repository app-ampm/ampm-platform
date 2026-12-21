import { useDecideHotelProposal } from "@ampm/api-client";
import type {
  HotelProposalClientView,
  HotelProposalDecision,
  HotelProposalDecisionRequest,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

export interface ProposalDecisions {
  /** The answer on its way to AMPM, if one is. */
  readonly pending: HotelProposalDecision | undefined;
  /** Records an answer; a press while one is on its way is ignored. `onDone` runs once AMPM has it. */
  readonly decide: (answer: HotelProposalDecisionRequest, onDone?: () => void) => void;
}

/** The client's answer to a shared proposal: yes, no, or a change (CP-10). */
export function useProposalDecision(
  proposal: Pick<HotelProposalClientView, "id" | "enquiryId">,
): ProposalDecisions {
  const toast = useToast();
  const mutation = useDecideHotelProposal(proposal.id, proposal.enquiryId);
  const decide = (answer: HotelProposalDecisionRequest, onDone?: () => void): void => {
    if (mutation.isPending) return;
    mutation.mutate(answer, {
      onSuccess: onDone,
      onError: () =>
        toast.show({ title: "Your answer didn’t reach us. Try again.", tone: "danger" }),
    });
  };
  return { pending: mutation.isPending ? mutation.variables?.decision : undefined, decide };
}
