import { isFeatureOn, useMe, useStaffAccess } from "@ampm/api-client";
import {
  GUESTS_FEATURE,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type WeddingProjectSummary,
} from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const CHECK_INS = "guests.function_check_ins";

export interface CheckInPermissions {
  /** See whom each function expects, and who is in. */
  readonly canOpen: boolean;
  /** Put guests in, and take that back. */
  readonly canMark: boolean;
}

/**
 * What the person may do at the door of a wedding's functions (permission-matrix §5.10, note 47): the Project Manager, the
 * RSVP team and Hospitality, while the day and the guests are switched on. The server decides.
 *
 *   const { canOpen, canMark } = useCheckInPermissions(wedding);
 */
export function useCheckInPermissions(
  wedding: Pick<WeddingProjectSummary, "id" | "status" | "projectLead"> | undefined,
): CheckInPermissions {
  const me = useMe().data;
  const access = useStaffAccess();
  const mayOn = useMayOnWedding();
  const isOn = [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE].every((feature) =>
    isFeatureOn(me, feature),
  );
  const canOpen = isOn && access.holds(`${CHECK_INS}.read`);
  const isOpen = wedding !== undefined && wedding.status !== "closed";
  return { canOpen, canMark: canOpen && isOpen && mayOn(`${CHECK_INS}.update`)(wedding) };
}
