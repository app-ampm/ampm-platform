import { hasOwnWedding, isFeatureOn } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

/**
 * Whether this person's phone keeps their weddings for when there is no signal, while the wedding day is switched on:
 * the team's do (D-412), and those of a family whose wedding AMPM plans (D-417). A demo prospect's keeps nothing.
 *
 * @example
 * if (!keepsWeddings(me)) await keeper.forget();
 */
export const keepsWeddings = (me: MeResponse): boolean =>
  (me.principal.type === "staff" || hasOwnWedding(me)) &&
  isFeatureOn(me, WEDDINGS_FEATURE) &&
  isFeatureOn(me, WEDDING_DAY_FEATURE);
