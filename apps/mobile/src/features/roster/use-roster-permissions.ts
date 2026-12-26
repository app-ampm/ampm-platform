import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";
import { can } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const SHIFTS = "tasks.staff_assignments";

export interface RosterPermissions {
  /** Whether the wedding has a roster for them: all of it, or their own times. */
  readonly canOpen: boolean;
  /** They read everybody's shifts, and not their own alone. */
  readonly readsAll: boolean;
  /** Put people on shifts, and send everyone their times. */
  readonly canWrite: boolean;
}

/**
 * What the person may do with a wedding's roster (permission-matrix §5.13, note 42). There is none while the wedding day is
 * switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { readsAll, canWrite } = useRosterPermissions(wedding);
 */
export function useRosterPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): RosterPermissions {
  const me = useMe().data;
  const principal = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  if (!isOn || principal === null) return { canOpen: false, readsAll: false, canWrite: false };
  const projectId = wedding.id;
  const readsAll = can(principal, `${SHIFTS}.update`, { projectId });
  // Somebody's own is a record of theirs, on a wedding they are on.
  const own = { projectId, ownerId: principal.userId };
  const isOnIt = principal.projectIds?.includes(projectId) === true;
  return {
    canOpen: readsAll || (isOnIt && can(principal, `${SHIFTS}.read`, own)),
    readsAll,
    canWrite: readsAll && wedding.status !== "closed",
  };
}
