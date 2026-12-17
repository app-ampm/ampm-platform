import { useQuery } from "@tanstack/react-query";
import {
  destinationBrowseResponse,
  destinationDetailView,
  type DestinationBrowseResponse,
  type DestinationDetailView,
} from "@ampm/core";

import { useApiClient } from "../provider";

export const DESTINATIONS_QUERY_KEY = ["hotels", "destinations"] as const;

/**
 * The destinations a client may browse (`GET /hotels/destinations`, CP-01/02, feature 9.4b): reach-scoped,
 * only those with active hotels, each with its in-reach hotel count. A bounded reference set, not paginated.
 */
export function useDestinations() {
  const api = useApiClient();
  return useQuery<DestinationBrowseResponse>({
    queryKey: DESTINATIONS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/hotels/destinations", destinationBrowseResponse, signal),
  });
}

/**
 * One destination's About (`GET /hotels/destinations/:id`, CP-03, W5 slice 5b): its description, when to
 * go and how to get there, with its hotels in the caller's reach counted. Out of reach, a 404.
 *
 * @example
 * const about = useDestination(destinationId).data?.bestSeason;
 */
export function useDestination(id: string) {
  const api = useApiClient();
  return useQuery<DestinationDetailView>({
    queryKey: [...DESTINATIONS_QUERY_KEY, id],
    queryFn: ({ signal }) => api.get(`/hotels/destinations/${id}`, destinationDetailView, signal),
  });
}
