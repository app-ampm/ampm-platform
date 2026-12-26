import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";
import { can } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const LOST = "rooms.lost_found";

export interface LostPropertyPermissions {
  readonly canOpen: boolean;
  /** Write down something that was found. */
  readonly canAdd: boolean;
  /** Change what one says, its photos and where it stands. */
  readonly canChange: boolean;
}

/**
 * What the person may do with what was found at a wedding (permission-matrix §5.11, §7, note 49, D-425): Hospitality
 * writes it down, and with the Project Manager gives it back; the RSVP team reads it. The server decides.
 *
 *   const { canAdd, canChange } = useLostPropertyPermissions(wedding);
 */
export function useLostPropertyPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status">,
): LostPropertyPermissions {
  const me = useMe().data;
  const principal = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const may = (action: string): boolean =>
    isOn && principal !== null && can(principal, `${LOST}.${action}`, { projectId: wedding.id });
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: may("read"),
    canAdd: isOpen && may("create"),
    canChange: isOpen && may("update"),
  };
}
