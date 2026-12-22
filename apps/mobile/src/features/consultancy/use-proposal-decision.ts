import { useDecideHotelProposal } from "@ampm/api-client";
import type {
  HotelProposalClientView,
  HotelProposalDecision,
  HotelProposalDecisionRequest,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useRefusalWords } from "@/features/own-weddings/use-refusal-words";

export interface ProposalDecisions {
  /** The answer on its way to AMPM, if one is. */
  readonly pending: HotelProposalDecision | undefined;
  /** Records an answer; a press while one is on its way is ignored. `onDone` gets the proposal once AMPM has it. */
  readonly decide: (
    answer: HotelProposalDecisionRequest,
    onDone?: (answered: HotelProposalClientView) => void,
  ) => void;
}

/** The client's answer to a shared proposal: yes, no, or a change (CP-10). */
export function useProposalDecision(
  proposal: Pick<HotelProposalClientView, "id" | "enquiryId">,
): ProposalDecisions {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  const mutation = useDecideHotelProposal(proposal.id, proposal.enquiryId);
  const decide: ProposalDecisions["decide"] = (answer, onDone) => {
    if (mutation.isPending) return;
    mutation.mutate(answer, {
      onSuccess: onDone,
      onError: (error) =>
        toast.show({
          title: refusalWords(error, "Your answer didn’t reach us. Try again."),
          tone: "danger",
        }),
    });
  };
  return { pending: mutation.isPending ? mutation.variables?.decision : undefined, decide };
}
