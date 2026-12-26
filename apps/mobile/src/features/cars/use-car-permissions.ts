import type { WeddingProjectSummary } from "@ampm/core";
import { useStaffAccess } from "@ampm/api-client";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const CARS = "rooms.vehicles_transfers_passengers";
/** The drivers' sheet is a report, with a right of its own to take it away (§5.16). */
const MANIFEST = "reports.rooming_list_arrival_or";

export interface CarPermissions {
  /** Read which car goes when, and who is in it. */
  readonly canRead: boolean;
  /** Write a car down, and send one for some guests. */
  readonly canAdd: boolean;
  readonly canChange: boolean;
  /** Take a car away, and call a ride off. */
  readonly canRemove: boolean;
  readonly canPrint: boolean;
}

/**
 * What the person may do with the cars of one wedding (permission-matrix §5.11, D-388): Hospitality plans them, the Project
 * Manager changes them, the RSVP team reads them without the drivers' numbers. Without a wedding, or on a finished one,
 * nothing but reading. The server decides.
 *
 *   const { canAdd } = useCarPermissions(wedding);
 */
export function useCarPermissions(
  wedding: Pick<WeddingProjectSummary, "id" | "status" | "projectLead"> | undefined,
): CarPermissions {
  const { travel } = useGuestPermissions();
  const access = useStaffAccess();
  const mayOn = useMayOnWedding();
  const canRead = travel.canRead && access.holds(`${CARS}.read`);
  const isOpen = wedding !== undefined && wedding.status !== "closed";
  const may = (key: string): boolean => canRead && isOpen && mayOn(key)(wedding);
  return {
    canRead,
    canAdd: may(`${CARS}.create`),
    canChange: may(`${CARS}.update`),
    canRemove: may(`${CARS}.delete`),
    canPrint: may(`${MANIFEST}.export`),
  };
}
