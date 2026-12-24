import type { ClientApproval } from "@ampm/core";

import { useWaitingApprovals } from "./use-waiting-approvals";

/**
 * What waits for the family on a record of theirs, an enquiry say; undefined where nothing does.
 *
 *   const waitingOn = useWaitingApprovalOf();
 *   waitingOn(enquiry.id)?.answerBy // "2026-12-29"
 */
export function useWaitingApprovalOf(): (entityId: string) => ClientApproval | undefined {
  const { items } = useWaitingApprovals();
  return (entityId) => items.find(({ opens }) => opens.entityId === entityId);
}
