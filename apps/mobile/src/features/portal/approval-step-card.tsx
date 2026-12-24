import type { ClientApproval } from "@ampm/core";

import { approvalHref, stepWords } from "@/features/approvals/approvals.format";

import { StepCard } from "./next-step-card";

export interface ApprovalStepCardProps {
  /** What needs the reader's yes, the soonest first; nothing is shown for none. */
  readonly approvals: readonly ClientApproval[];
  readonly className?: string | undefined;
}

/**
 * The gold card of a wedding's home while something needs the reader's yes (CP-20, CP-35): the soonest one,
 * the day AMPM asked for an answer by, and how many wait behind it.
 *
 *   <ApprovalStepCard approvals={mine} />
 */
export function ApprovalStepCard({ approvals, className }: ApprovalStepCardProps) {
  const [first, ...others] = approvals;
  if (!first) return null;
  return (
    <StepCard
      {...stepWords(first, others.length, new Date())}
      button="Look and decide"
      href={approvalHref(first) ?? "/portal/approvals"}
      className={className}
    />
  );
}
