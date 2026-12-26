import { useQuery } from "@tanstack/react-query";
import {
  clientHouseholdTravel,
  clientTravel,
  type ClientHouseholdTravel,
  type ClientTravel,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { clientGuestsKey } from "./use-client-guests";

/*
 * How a wedding's guests come and go home, as its own family reads it (CP-31, CP-32, D-391): how many on which day, how
 * many are here, and how each household travels. Read only, and beside the guests it is of.
 */

const travelKey = (projectId: string) => [...clientGuestsKey(projectId), "travel"] as const;
const travelPath = (projectId: string): string => `/projects/weddings/${projectId}/travel`;

/** How many come on which day and how many are here; `numbers` is null while AMPM has not shown the guests yet. */
export function useClientTravel(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientTravel>({
    queryKey: travelKey(projectId),
    queryFn: ({ signal }) => api.get(travelPath(projectId), clientTravel, signal),
    enabled: projectId !== "",
    staleTime: 0,
  });
}

/** How one household travels. Asks nothing while none is open. */
export function useClientHouseholdTravel(projectId: string, householdId: string | null) {
  const api = useApiClient();
  return useQuery<ClientHouseholdTravel>({
    queryKey: [...travelKey(projectId), householdId],
    queryFn: ({ signal }) =>
      api.get(`${travelPath(projectId)}/households/${householdId}`, clientHouseholdTravel, signal),
    enabled: projectId !== "" && householdId !== null,
    staleTime: 0,
  });
}
