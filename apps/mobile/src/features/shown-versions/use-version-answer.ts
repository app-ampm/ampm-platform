import { useDecideApproval } from "@ampm/api-client";
import type { ApprovalDecision, ClientApproval } from "@ampm/core";

import { neededAfterYours } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useSayAnswer } from "@/features/approvals/use-say-answer";

export interface VersionAnswer {
  /** The answer on its way to AMPM, if one is. */
  readonly pending: ApprovalDecision | undefined;
  /** `onDone` once AMPM has it; a press while one is on its way is ignored. */
  readonly send: (decision: ApprovalDecision, comment?: string, onDone?: () => void) => void;
}

/** What is said once AMPM has the answer; a yes names whoever still has to say theirs. */
function thanksFor(decision: ApprovalDecision, stillNeeded: string | null): string {
  if (decision === "revision_requested") return "We have it. A new version comes to you next.";
  if (decision === "rejected") return "You said no. We’ll talk it over with you.";
  return stillNeeded
    ? `You said yes. We’re waiting for ${stillNeeded}.`
    : "You said yes. It’s settled.";
}

/**
 * The family's answer about a version of a design or an invitation: yes, what should change, or no (CP-29, CP-30,
 * AC-09.1).
 *
 *   const { pending, send } = useVersionAnswer(approval);
 */
export function useVersionAnswer(approval: ClientApproval): VersionAnswer {
  const say = useSayAnswer();
  const readerId = useReaderId();
  const decide = useDecideApproval(approval);
  return {
    pending: decide.isPending ? decide.variables.decision : undefined,
    send: (decision, comment, onDone = () => undefined) => {
      if (decide.isPending) return;
      const thanks = thanksFor(decision, neededAfterYours(approval, readerId));
      const given = comment ? { decision, comment } : { decision };
      say(decide.mutateAsync(given), thanks, onDone);
    },
  };
}
