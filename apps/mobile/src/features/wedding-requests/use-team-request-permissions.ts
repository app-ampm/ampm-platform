import { isFeatureOn, staffPolicyPrincipal, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";
import { canRequest, requestReach, type RequestAction } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

export interface TeamRequestPermissions {
  /** Known to be switched off with the weddings, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  readonly userId: string | undefined;
  /** Whether they reach any family's requests, of whichever weddings. */
  readonly canOpen: boolean;
  /** Whether they take requests on; the rest read them. */
  readonly takesThemOn: boolean;
}

/**
 * What the person may do with the families' requests as a whole (permission-matrix §5.9). What they may do with
 * one of them comes with it, from the server (`can`).
 *
 *   const { canOpen, takesThemOn } = useTeamRequestPermissions();
 */
export function useTeamRequestPermissions(): TeamRequestPermissions {
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal = me && isOn ? staffPolicyPrincipal(me) : null;
  const reaches = (action: RequestAction): boolean =>
    principal !== null && Object.values(requestReach(principal, action)).some(Boolean);
  return {
    isOff: me !== undefined && !isOn,
    userId: me?.principal.userId,
    canOpen: reaches("read"),
    takesThemOn: reaches("update"),
  };
}

export interface WeddingRequestPermissions {
  /** Whether the wedding has a Requests tab for them. */
  readonly canOpen: boolean;
  /** Write one down for the family, from a call (D-321). */
  readonly canWriteDown: boolean;
}

/**
 * What the person may do with one wedding's requests. The Hotel team reaches those about a hotel, so it has the
 * tab too.
 *
 *   const { canOpen, canWriteDown } = useWeddingRequestPermissions(wedding);
 */
export function useWeddingRequestPermissions(
  wedding: WeddingProjectStaffView,
): WeddingRequestPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const may = (action: RequestAction, isAboutHotel: boolean): boolean =>
    principal !== null && canRequest(principal, action, { projectId: wedding.id, isAboutHotel });
  return { canOpen: may("read", true), canWriteDown: may("create", false) };
}
