import { isFeatureOn, useMe, useStaffAccess } from "@ampm/api-client";
import { GUESTS_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";

const HEADCOUNTS = "menus.headcounts";

/**
 * Whether the person reads the numbers a hotel was given, and whether they give them: the wedding's Project Manager and
 * the Super Admin (permission-matrix §5.12, D-381). The server decides, wedding by wedding.
 *
 *   const { canRead, canGive } = useNumbersPermissions();
 */
export function useNumbersPermissions(): { readonly canRead: boolean; readonly canGive: boolean } {
  const access = useStaffAccess();
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, GUESTS_FEATURE);
  return {
    canRead: isOn && access.holds(`${HEADCOUNTS}.read`),
    canGive: isOn && access.holds(`${HEADCOUNTS}.create`),
  };
}
