import { isFeatureOn, staffPolicyPrincipal, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";
import { billsAcross, milestonesAcross } from "@ampm/policy";

export interface OwedPermissions {
  /** Known to be switched off with the weddings, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  /** Whether they read what clients pay, on every wedding or on theirs. */
  readonly readsClients: boolean;
  /** Whether they read what a hotel or a vendor asks for, on every wedding or on theirs. */
  readonly readsSuppliers: boolean;
  readonly canOpen: boolean;
}

/**
 * What the person reads of the payments of every wedding (permission-matrix §5.2 and §5.7, D-325). The server
 * decides, and lists only the weddings they reach.
 *
 *   const { readsClients, readsSuppliers } = useOwedPermissions();
 */
export function useOwedPermissions(): OwedPermissions {
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal = me && isOn ? staffPolicyPrincipal(me) : null;
  const readsClients = principal !== null && milestonesAcross(principal).onTheirs;
  const readsSuppliers = principal !== null && billsAcross(principal).onTheirs.length > 0;
  return {
    isOff: me !== undefined && !isOn,
    readsClients,
    readsSuppliers,
    canOpen: readsClients || readsSuppliers,
  };
}
