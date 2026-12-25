import { WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

import { isFeatureOn } from "./features";

const canReadWeddings = (me: MeResponse): boolean =>
  isFeatureOn(me, WEDDINGS_FEATURE) && me.entitlements.modules.includes("wedding_workspace");

/**
 * Whether the signed-in client is on a wedding AMPM plans, with weddings switched on (D-315): it opens
 * their Wedding tab and makes their home the wedding's.
 *
 * @example
 * const isOpen = hasOwnWedding(useMe().data);
 */
export function hasOwnWedding(me: MeResponse | undefined): boolean {
  return me?.principal.type === "client" && canReadWeddings(me);
}

/**
 * Whether the signed-in person is a demo prospect, who may look around the sample wedding (D-316). It opens
 * the same pages as a family's own, to read and nothing more.
 *
 * @example
 * const isSample = hasSampleWedding(useMe().data);
 */
export function hasSampleWedding(me: MeResponse | undefined): boolean {
  return me?.principal.type === "demo" && canReadWeddings(me);
}
