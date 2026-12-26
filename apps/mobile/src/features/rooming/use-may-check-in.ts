import { isFeatureOn, useMe } from "@ampm/api-client";
import { GUESTS_FEATURE, WEDDING_DAY_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

/**
 * Whether the person checks rooms in and out on a wedding, and takes either back (permission-matrix §7, D-423): the
 * hospitality team and the Super Admin, while the wedding day is switched on. The server decides.
 *
 *   const mayCheckIn = useMayCheckIn(projectId);
 */
export function useMayCheckIn(projectId: string): boolean {
  const me = useMe().data;
  const principal = useWeddingPrincipal()({ id: projectId });
  const isOn = [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE].every((feature) =>
    isFeatureOn(me, feature),
  );
  if (!isOn || principal === null) return false;
  return (
    canTransition(principal, "room_allocation", "confirmed", "checked_in", { projectId }) !== null
  );
}
