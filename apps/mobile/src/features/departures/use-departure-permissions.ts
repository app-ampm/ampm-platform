import { isFeatureOn, useMe, useStaffAccess } from "@ampm/api-client";
import {
  GUESTS_FEATURE,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type WeddingProjectSummary,
} from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const DEPARTURES = "rooms.guest_departures";

export interface DeparturePermissions {
  /** Read who has gone home, and who is still here. */
  readonly canOpen: boolean;
  /** Say that somebody has left or never came, and take it back. */
  readonly canMark: boolean;
}

/**
 * What the person may do as a wedding's guests go home (permission-matrix §5.11, note 48, D-424): Hospitality and the RSVP
 * team say who has left, the Project Manager reads it, while the day and the guests are switched on. The server decides.
 *
 *   const { canOpen, canMark } = useDeparturePermissions(wedding);
 */
export function useDeparturePermissions(
  wedding: Pick<WeddingProjectSummary, "id" | "status" | "projectLead"> | undefined,
): DeparturePermissions {
  const me = useMe().data;
  const access = useStaffAccess();
  const mayOn = useMayOnWedding();
  const isOn = [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE].every((feature) =>
    isFeatureOn(me, feature),
  );
  const canOpen = isOn && access.holds(`${DEPARTURES}.read`);
  const isOpen = wedding !== undefined && wedding.status !== "closed";
  return { canOpen, canMark: canOpen && isOpen && mayOn(`${DEPARTURES}.update`)(wedding) };
}
