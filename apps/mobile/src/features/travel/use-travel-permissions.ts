import type { WeddingProjectSummary } from "@ampm/core";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const TRAVEL = "rooms.travel_segments";

export interface TravelPermissions {
  /** Read who comes and leaves when. */
  readonly canOpen: boolean;
  /** Read who has not said how they come: whoever reads the guests and what they answered. */
  readonly canReadWaiting: boolean;
  readonly canAdd: boolean;
  /** Change a journey, and call one off. */
  readonly canChange: boolean;
}

/**
 * What the person may do with the travel of one wedding (permission-matrix §5.11, D-386): the RSVP team and Hospitality
 * write it down, the Project Manager reads it. Without a wedding, or on a finished one, nothing but reading. The server
 * decides.
 *
 *   const { canAdd } = useTravelPermissions(wedding);
 */
export function useTravelPermissions(
  wedding: Pick<WeddingProjectSummary, "id" | "status" | "projectLead"> | undefined,
): TravelPermissions {
  const guests = useGuestPermissions();
  const mayOn = useMayOnWedding();
  const canOpen = guests.travel.canRead;
  const isOpen = wedding !== undefined && wedding.status !== "closed";
  const may = (action: string): boolean =>
    canOpen && isOpen && mayOn(`${TRAVEL}.${action}`)(wedding);
  return {
    canOpen,
    canReadWaiting: canOpen && guests.canOpen && guests.replies.canRead,
    canAdd: may("create"),
    canChange: may("update"),
  };
}
