import { hasOwnWedding, useMe } from "@ampm/api-client";
import type { QueryErrorMeaning } from "@ampm/ui";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { DISCOVERY_CLOSED } from "./hotels.format";

/**
 * What a page of hotel discovery says to a client whose plan does not open it (not bought yet, or
 * ended), with the way to the plans: for an `EmptyState`, or as a `QueryErrorState`'s `notFound`, since
 * the server answers such a page with a 404. A page passes its own words where "hotel discovery" would
 * not say enough. The plans are on the home, or on the plan's own page for a client whose home is their
 * wedding (D-315).
 *
 * @example
 * const planNeeded = usePlanNeeded();
 * <QueryErrorState error={hotels.error} notFound={planNeeded} />
 */
export function usePlanNeeded(words: QueryErrorMeaning = DISCOVERY_CLOSED): QueryErrorMeaning {
  const { link } = useAreaNavigation();
  const plans = hasOwnWedding(useMe().data) ? "/portal/plan" : "/portal";
  return {
    icon: "lock",
    ...words,
    action: {
      label: "See plans",
      variant: "primary",
      ...link(plans),
    },
  };
}
