import type { QueryErrorMeaning } from "@ampm/ui";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { DISCOVERY_CLOSED } from "./hotels.format";

/**
 * What a page of hotel discovery says to a client whose plan does not open it (not bought yet, or
 * ended), with the way to the plans: for an `EmptyState`, or as a `QueryErrorState`'s `notFound`, since
 * the server answers such a page with a 404. A page passes its own words where "hotel discovery" would
 * not say enough.
 *
 * @example
 * const planNeeded = usePlanNeeded();
 * <QueryErrorState error={hotels.error} notFound={planNeeded} />
 */
export function usePlanNeeded(words: QueryErrorMeaning = DISCOVERY_CLOSED): QueryErrorMeaning {
  const { open } = useAreaNavigation();
  return {
    icon: "lock",
    ...words,
    action: {
      label: "See plans",
      variant: "primary",
      onPress: () => open("/portal"),
    },
  };
}
