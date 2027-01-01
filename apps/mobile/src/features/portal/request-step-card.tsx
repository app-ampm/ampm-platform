import type { ClientRequest } from "@ampm/core";

import { answererName, requestHref, REQUESTS } from "@/features/requests/requests.format";

import { StepCard, type StepCardProps } from "./next-step-card";

export interface RequestStepCardProps {
  /** The request AMPM asked something about. */
  readonly first: ClientRequest;
  /** How many more wait for the family to write back. */
  readonly others: number;
  readonly look?: StepCardProps["look"];
}

/**
 * The ivory card of a wedding's home while AMPM waits for the family to write back about something they asked
 * for (CP-20, CP-37, D-320). It opens that request, or the list when there are more.
 *
 *   <RequestStepCard first={request} others={0} />
 */
export function RequestStepCard({ first, others, look }: RequestStepCardProps) {
  const more = others === 1 ? " One more waits after it." : ` ${others} more wait after it.`;
  return (
    <StepCard
      label="Needs your reply"
      title={first.title}
      body={`${answererName(first, "AMPM")} asked you something about it.${others > 0 ? more : ""}`}
      button="Write back"
      href={others > 0 ? REQUESTS : requestHref(first.id)}
      look={look}
    />
  );
}
