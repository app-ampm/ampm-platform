import { useQuery } from "@tanstack/react-query";
import { clientBudget, type ClientBudget } from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/**
 * The family's own budget (CP-24): the lines AMPM shares with them, what is planned and what they approved. It
 * hangs under their weddings, so reading those again reads this too.
 *
 *   const budget = useClientBudget(wedding.id);
 */
export function useClientBudget(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientBudget>({
    queryKey: [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "budget"],
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}/budget`, clientBudget, signal),
  });
}
