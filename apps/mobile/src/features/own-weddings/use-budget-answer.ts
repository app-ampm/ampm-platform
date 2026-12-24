import { useDecideApproval } from "@ampm/api-client";
import {
  isAppError,
  type ApprovalDecision,
  type ApprovalDecisionInput,
  type ClientApproval,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import { neededAfterYours } from "@/features/approvals/approvals.format";

import { useRefusalWords } from "./use-refusal-words";

export interface BudgetAnswer {
  /** The answer on its way to AMPM, if one is. */
  readonly pending: ApprovalDecision | undefined;
  /** Sends an answer and says so; a press while one is on its way is ignored. `onDone` once AMPM has it. */
  readonly answer: (given: ApprovalDecisionInput, onDone: () => void) => void;
}

/** What is said once AMPM has the answer; a yes names whoever still has to say theirs. */
function thanksFor(decision: ApprovalDecision, stillNeeded: string | null): string {
  if (decision === "revision_requested")
    return "We have it. We’ll come back to you with a new one.";
  if (decision === "rejected") return "You said no. We’ll talk it over with you.";
  return stillNeeded
    ? `You said yes. We’re waiting for ${stillNeeded}.`
    : "You said yes. It’s agreed.";
}

/** Why an answer did not count: the other of them was first, or AMPM took the question back; or it was lost. */
const whyNot = (error: unknown): string =>
  isAppError(error) && error.code === "conflict"
    ? error.message
    : "Your answer didn’t reach us. Try again.";

/**
 * The family's answer about one amount of their budget: yes, a change, or no (CP-35).
 *
 *   const { pending, answer } = useBudgetAnswer(approval, readerId);
 */
export function useBudgetAnswer(approval: ClientApproval, readerId: string): BudgetAnswer {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  const decide = useDecideApproval(approval);
  const answer: BudgetAnswer["answer"] = (given, onDone) => {
    if (decide.isPending) return;
    const title = thanksFor(given.decision, neededAfterYours(approval, readerId));
    // The promise, not mutate's callbacks: those are dropped once the answer takes the question off the page.
    void decide.mutateAsync(given).then(
      () => {
        toast.show({ title, tone: "success" });
        onDone();
      },
      (error: unknown) =>
        toast.show({
          title: refusalWords(error, whyNot(error)),
          tone: "danger",
        }),
    );
  };
  return { pending: decide.isPending ? decide.variables.decision : undefined, answer };
}
