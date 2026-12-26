import { useQuery } from "@tanstack/react-query";
import { teamToday, type TeamToday } from "@ampm/core";

import { useApiClient } from "../provider";
import { TEAM_TODAY_QUERY_KEY } from "./wedding-keys";

/** Others begin a function and move its times too, and a day turns by itself. */
export const TEAM_TODAY_REFRESH_MS = 60_000;

/**
 * What is on today at the weddings the reader opens, with their own times and the next moment they call (TW-01, D-421).
 *
 *   const { data } = useTeamToday({ enabled: hasWeddingDay });
 */
export function useTeamToday({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<TeamToday>({
    queryKey: TEAM_TODAY_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/projects-admin/today", teamToday, signal),
    refetchInterval: TEAM_TODAY_REFRESH_MS,
    enabled,
  });
}
