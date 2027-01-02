import { useMe } from "@ampm/api-client";
import type { QueryErrorMeaning } from "@ampm/ui";

import { usePlanNeeded } from "./use-plan-needed";

/**
 * Why a hotel or a place is not there, for the server answers 404 both ways: the plan that opens them, for a client
 * without one (in `closed`, or the words of every page of discovery), else that there is none.
 *
 *   const notFound = useNoHotels({ title: "Hotel not found" }, PLAN_CLOSED);
 */
export function useNoHotels(
  gone: QueryErrorMeaning,
  closed?: QueryErrorMeaning,
): QueryErrorMeaning {
  const planNeeded = usePlanNeeded(closed);
  const me = useMe().data;
  const isWithoutPlan =
    me?.principal.type === "client" && !me.entitlements.modules.includes("hotel_discovery");
  return isWithoutPlan ? planNeeded : gone;
}
