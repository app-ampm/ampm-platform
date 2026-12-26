import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const ARTISTS = "vendors.artist_bookings";
const THINGS = "vendors.production_items";
const FEES = "vendors.artist_fee_internal";

export interface ProductionPermissions {
  /** Whether the wedding has a page of artists and production for them. */
  readonly canOpen: boolean;
  /** Add an act, change it and say how far it is. */
  readonly canWriteActs: boolean;
  /** The same of what a stage needs. */
  readonly canWriteThings: boolean;
  /** Take either away for good: the Super Admin's. */
  readonly canRemove: boolean;
  /** RESTRICTED-FINANCE: read what an act is paid, and write it. */
  readonly canReadFees: boolean;
  readonly canWriteFees: boolean;
}

/**
 * What the person may do with who performs at a wedding and what its stages need (permission-matrix §5.8, note 40). There
 * is none of it while the wedding day is switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { canWriteActs, canWriteThings } = useProductionPermissions(wedding);
 */
export function useProductionPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): ProductionPermissions {
  const me = useMe().data;
  const mayOn = useMayOnWedding();
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const may = (key: string): boolean => isOn && mayOn(key)(wedding);
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: may(`${ARTISTS}.read`),
    canWriteActs: isOpen && may(`${ARTISTS}.update`),
    canWriteThings: isOpen && may(`${THINGS}.update`),
    canRemove: isOpen && may(`${ARTISTS}.delete`),
    canReadFees: may(`${FEES}.read`),
    canWriteFees: isOpen && may(`${FEES}.update`),
  };
}
