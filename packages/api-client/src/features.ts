import type { MeResponse } from "@ampm/core";

/**
 * Whether a switched part of AMPM is on (D-306). Off until `/me` answers, and for an API that does not
 * say.
 *
 * @example
 * isFeatureOn(me, WEDDINGS_FEATURE); // the Weddings area, and what only makes sense beside it
 */
export function isFeatureOn(
  me: Partial<Pick<MeResponse, "features">> | undefined,
  feature: string,
): boolean {
  return me?.features?.includes(feature) ?? false;
}
