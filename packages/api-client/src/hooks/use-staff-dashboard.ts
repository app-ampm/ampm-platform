import { useQuery } from "@tanstack/react-query";
import { staffDashboard } from "@ampm/core";

import { useApiClient } from "../provider";

export const STAFF_DASHBOARD_QUERY_KEY = ["dashboard"] as const;

/**
 * The staff dashboard's counts (`GET /dashboard`, TW-01, D-233): a card the caller's role may not see
 * comes back null. Refreshed every minute while the screen is open, so the counts keep up with the day.
 *
 *   const dashboard = useStaffDashboard();
 *   dashboard.data?.leads?.new;
 */
export function useStaffDashboard(options: { readonly enabled?: boolean | undefined } = {}) {
  const api = useApiClient();
  return useQuery({
    queryKey: STAFF_DASHBOARD_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/dashboard", staffDashboard, signal),
    refetchInterval: 60_000,
    enabled: options.enabled ?? true,
  });
}
