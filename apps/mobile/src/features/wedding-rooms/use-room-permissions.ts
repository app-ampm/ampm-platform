import { isFeatureOn, useMe } from "@ampm/api-client";
import { GUESTS_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const ROOMS = "rooms.room_blocks_client_fields";
const RATES = "rooms.room_blocks_internal_rate";

export interface RoomPermissions {
  /** Whether the wedding has a Rooms page for them. */
  readonly canOpen: boolean;
  /** Have rooms held, change them and give them back. */
  readonly canHold: boolean;
  /** Read what AMPM itself pays for one (RESTRICTED-FINANCE). */
  readonly canReadRates: boolean;
  readonly canSetRates: boolean;
}

/**
 * What the person may do with the rooms held for a wedding (permission-matrix §5.11, D-382): the Hotel team, its Project
 * Manager and the Super Admin hold them, and the rest of its team that looks after guests reads. There are none while the
 * guests are switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { canHold, canReadRates } = useRoomPermissions(wedding);
 */
export function useRoomPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): RoomPermissions {
  const me = useMe().data;
  const mayOn = useMayOnWedding();
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, GUESTS_FEATURE);
  const may = (key: string): boolean => isOn && mayOn(key)(wedding);
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: may(`${ROOMS}.read`),
    canHold: isOpen && may(`${ROOMS}.create`),
    canReadRates: may(`${RATES}.read`),
    canSetRates: isOpen && may(`${RATES}.update`),
  };
}
