import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const CHECKS = "functions.readiness_checklist_items";
const EXCEPTIONS = "functions.readiness_exceptions";

export interface ReadinessPermissions {
  /** Whether the wedding has a page of checks for them. */
  readonly canOpen: boolean;
  /** Give a function its checks, add one, and say what one is, whose and by when. */
  readonly canWrite: boolean;
  /** Mark where one stands, and ask to go live without it. */
  readonly canMark: boolean;
  /** Allow that, and let go of a required check: the Super Admin's alone. */
  readonly canAllow: boolean;
}

/**
 * What the person may do with the checks before a wedding's functions (permission-matrix §5.6, note 39). There are none
 * while the wedding day is switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { canWrite, canMark } = useReadinessPermissions(wedding);
 */
export function useReadinessPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): ReadinessPermissions {
  const me = useMe().data;
  const mayOn = useMayOnWedding();
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const may = (key: string): boolean => isOn && mayOn(key)(wedding);
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: may(`${CHECKS}.read`),
    canWrite: isOpen && may(`${CHECKS}.create`),
    canMark: isOpen && may(`${CHECKS}.update`),
    canAllow: isOpen && may(`${EXCEPTIONS}.approve`),
  };
}
