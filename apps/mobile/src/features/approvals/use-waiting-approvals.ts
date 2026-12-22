import { hasOwnWedding, useClientApprovals, useMe } from "@ampm/api-client";
import type { ClientApproval } from "@ampm/core";

import { useIsSignedIn } from "@/lib/session";

/**
 * What still waits for the family of the reader's weddings; nothing, and nothing asked for, for someone on
 * no wedding.
 *
 *   const { items } = useWaitingApprovals();
 */
export function useWaitingApprovals() {
  const me = useMe({ enabled: useIsSignedIn() });
  return useClientApprovals({ state: "waiting" }, { enabled: hasOwnWedding(me.data) });
}

/** Those of them that need the reader's own answer, the soonest first: the gold count on Approvals. */
export const useApprovalsToAnswer = (): readonly ClientApproval[] =>
  useWaitingApprovals().items.filter(({ canDecide }) => canDecide);
