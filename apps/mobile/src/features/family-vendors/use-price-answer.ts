import { useDecideApproval } from "@ampm/api-client";
import type { ApprovalDecision, ClientVendorProposal } from "@ampm/core";

import { useSayAnswer } from "@/features/approvals/use-say-answer";

const THANKS = {
  revision_requested: "We have it. We’ll come back to you with a new price.",
  rejected: "You said no to the price. We’ll talk it over with you.",
} as const;

export interface PriceAnswer {
  /** The answer on its way to AMPM, if one is. */
  readonly pending: ApprovalDecision | undefined;
  /** `onDone` once AMPM has it; a press while one is on its way is ignored. */
  readonly send: (decision: keyof typeof THANKS, comment: string, onDone: () => void) => void;
}

/**
 * What the family says of a vendor's price other than yes, which `useVendorChoice` gives: what should change, or no to
 * the price of one they have chosen (CP-27).
 *
 *   const { pending, send } = usePriceAnswer(price.approval);
 */
export function usePriceAnswer(approval: ClientVendorProposal["approval"]): PriceAnswer {
  const say = useSayAnswer();
  const decide = useDecideApproval(approval);
  return {
    pending: decide.isPending ? decide.variables.decision : undefined,
    send: (decision, comment, onDone) => {
      if (decide.isPending) return;
      say(decide.mutateAsync({ decision, comment }), THANKS[decision], onDone);
    },
  };
}
