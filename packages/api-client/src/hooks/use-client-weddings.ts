import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clientWeddingDetail,
  clientWeddingList,
  type ClientWeddingDetail,
  type ClientWeddingList,
} from "@ampm/core";

import { hasOwnWedding, hasSampleWedding } from "../own-wedding";
import { useApiClient } from "../provider";
import { ME_QUERY_KEY, useMe } from "./use-me";

/** Not under the team's key: the two are never the same person's. */
export const CLIENT_WEDDINGS_QUERY_KEY = ["projects", "weddings"] as const;

/**
 * The signed-in client's own weddings (`GET /projects/weddings`, D-307): where each stands and what AMPM
 * left them while one is on hold; for a demo prospect, the sample one. Asks nothing while weddings are
 * switched off, or of someone on none.
 *
 *   const held = useClientWeddings().data?.items.filter(({ status }) => status === "on_hold");
 */
export function useClientWeddings() {
  const api = useApiClient();
  const me = useMe().data;
  const enabled = hasOwnWedding(me) || hasSampleWedding(me);
  return useQuery<ClientWeddingList>({
    queryKey: CLIENT_WEDDINGS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/projects/weddings", clientWeddingList, signal),
    enabled,
  });
}

/**
 * One of the client's weddings in full (`GET /projects/weddings/{id}`, CP-21): its hotels, the family's
 * people and who at AMPM works on it.
 *
 *   const team = useClientWedding(wedding.id).data?.team;
 */
export function useClientWedding(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientWeddingDetail>({
    queryKey: [...CLIENT_WEDDINGS_QUERY_KEY, projectId],
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}`, clientWeddingDetail, signal),
    // A form asks before its wedding is chosen.
    enabled: projectId !== "",
  });
}

/**
 * Reads again what the client may do and where their weddings stand, after the server refused a change
 * because a wedding was put on hold or closed since the page opened.
 *
 *   const refresh = useRefreshOwnAccess();
 */
export function useRefreshOwnAccess(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [ME_QUERY_KEY, CLIENT_WEDDINGS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}
