import { useClientRequests } from "@ampm/api-client";
import type { ClientRequest } from "@ampm/core";

import { useRequestsToAnswer } from "@/navigation/use-client-waiting";

/** The first of the family's requests AMPM asked them something about, and how many wait behind it. */
export function useRequestToAnswer(): {
  readonly first: ClientRequest;
  readonly others: number;
} | null {
  const waiting = useRequestsToAnswer();
  // The ones that wait for the family come first, so the one named here is the list's own first.
  const open = useClientRequests({ state: "open" }, { enabled: waiting > 0 });
  const first = open.items.find(({ status }) => status === "clarification_requested");
  return waiting > 0 && first ? { first, others: waiting - 1 } : null;
}
