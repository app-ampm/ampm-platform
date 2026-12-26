import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { weddingDepartures, type DepartureRequest, type WeddingDepartures } from "@ampm/core";

import { useApiClient } from "../provider";
import type { LiveReadOptions } from "./use-travel";
import { departuresKey, WEDDINGS_PATH } from "./wedding-keys";

/* The days a wedding's guests go home (TW-55, D-424). It needs a signal: nothing of it is kept on a phone. */

const path = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/departures`;

/**
 * Everybody who goes home, by household and day, and who of them has left.
 *
 *   const { data } = useDepartures(projectId, { refetchInterval: 60_000 });
 */
export function useDepartures(
  projectId: string,
  { enabled = true, refetchInterval }: LiveReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<WeddingDepartures>({
    queryKey: departuresKey(projectId),
    queryFn: ({ signal }) => api.get(path(projectId), weddingDepartures, signal),
    enabled,
    refetchInterval: refetchInterval ?? false,
  });
}

/**
 * Say that guests have left or never came, or take that back.
 *
 *   const say = useSayDeparted(projectId);
 *   say.mutate({ guestIds, outcome: "left" });
 */
export function useSayDeparted(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = departuresKey(projectId);
  return useMutation<WeddingDepartures, Error, DepartureRequest>({
    mutationFn: (body) =>
      api.request(path(projectId), { method: "PUT", body, schema: weddingDepartures }),
    onSuccess: (departures) => queryClient.setQueryData(queryKey, departures),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
