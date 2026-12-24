import { usePlans } from "@ampm/api-client";

/** The plan AMPM sells today, for the demo's price; undefined while it is read, or when there are more to choose from. */
export function useOnlyPlan() {
  const [plan, ...others] = usePlans().data?.items ?? [];
  return others.length === 0 ? plan : undefined;
}
