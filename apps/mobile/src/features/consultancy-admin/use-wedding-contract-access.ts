import type { BookingMilestoneStaffView } from "@ampm/core";
import { contractReach } from "@ampm/policy";

import {
  useWeddingPermissions,
  useWeddingPrincipal,
} from "@/features/weddings/use-wedding-permissions";

export interface WeddingContractAccess {
  /** Whether the reader opens the contracts the wedding has with its hotels. */
  readonly canOpen: boolean;
  /** Whether they keep them, so that the signed copy goes there rather than on the enquiry. */
  readonly canKeep: boolean;
}

/**
 * What the reader may do with the hotel contracts of the wedding an enquiry has joined (D-324); nothing for an
 * enquiry of no wedding, or while weddings are switched off, when the signed copy is attached to the enquiry
 * itself (D-132).
 */
export function useWeddingContractAccess({
  projectId,
}: Pick<BookingMilestoneStaffView, "projectId">): WeddingContractAccess {
  const { isOff } = useWeddingPermissions();
  const principalOn = useWeddingPrincipal();
  const principal = projectId && !isOff ? principalOn({ id: projectId }) : null;
  const may = (action: "read" | "update"): boolean =>
    principal !== null &&
    projectId !== null &&
    contractReach(principal, action, projectId).includes("hotel");
  return { canOpen: may("read"), canKeep: may("update") };
}
