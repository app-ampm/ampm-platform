import { useQuery } from "@tanstack/react-query";
import {
  clientFunctionDetail,
  clientFunctionList,
  type ClientFunctionDetail,
  type ClientFunctionList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/*
 * The family's own functions (CP-22, CP-23), narrower than the team's: no notes, and of a programme only the
 * lines AMPM has shared. They hang under the family's weddings, so reading those again reads these too.
 */

const functionsOf = (projectId: string) => `/projects/weddings/${projectId}/functions`;

/**
 * The functions of the family's wedding, by day; a cancelled one stays, with its date.
 *
 *   const functions = useClientFunctions(wedding.id);
 */
export function useClientFunctions(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientFunctionList>({
    queryKey: [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "functions"],
    queryFn: ({ signal }) => api.get(functionsOf(projectId), clientFunctionList, signal),
    // A form asks before its wedding is chosen.
    enabled: projectId !== "",
  });
}

/** One function of the family's wedding, with the programme shared with them. */
export function useClientFunction(projectId: string, functionId: string) {
  const api = useApiClient();
  return useQuery<ClientFunctionDetail>({
    queryKey: [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "functions", functionId],
    queryFn: ({ signal }) =>
      api.get(`${functionsOf(projectId)}/${functionId}`, clientFunctionDetail, signal),
  });
}
